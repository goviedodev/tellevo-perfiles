/**
 * Alta y consulta de perfiles capturados.
 *
 * EL PERFIL Y SUS DOS TRAMOS SE GUARDAN JUNTOS
 *
 * Un perfil sin tramos no sirve para volcar, y dos tramos sin perfil son basura
 * huérfana. El alta va en una transacción: cualquier fallo deja la base como
 * estaba.
 */
import { randomUUID } from "node:crypto";

import { CODIGO_PAIS, PREFIJO_PAIS, SENTIDOS } from "../../compartido/constantes.js";

const ES_VIGENTE = 1;

/**
 * Inserta un perfil con sus dos tramos.
 *
 * @returns {{captura_uuid: string}}
 */
export function guardarPerfil(bd, { tipoPerfil, perfil, tramos, instalacion }) {
  const uuid = randomUUID();
  const ahora = new Date().toISOString();

  bd.exec("BEGIN");
  try {
    insertarPerfil(bd, { uuid, ahora, tipoPerfil, perfil, instalacion });

    for (const sentido of SENTIDOS) {
      const tramo = tramos[sentido];
      if (tipoPerfil === "pasajero") {
        insertarPreferencia(bd, { uuid, sentido, tramo });
      } else {
        insertarRuta(bd, { uuid, sentido, tramo, ahora });
      }
    }

    bd.exec("COMMIT");
  } catch (error) {
    bd.exec("ROLLBACK");
    throw error;
  }

  return { captura_uuid: uuid };
}

function insertarPerfil(bd, { uuid, ahora, tipoPerfil, perfil, instalacion }) {
  const esConductor = tipoPerfil === "conductor";

  bd.prepare(
    `INSERT INTO usuario_empresa_capturado (
       captura_uuid, captura_tipo_perfil, captura_instalacion, captura_fecha,
       name, lastname, email, rut, banco_id, numero_cuenta, tipo,
       celular, codigo_pais, empresa_id, es_vigente, fecha_creacion
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuid,
    tipoPerfil,
    instalacion,
    ahora,
    perfil.nombre,
    perfil.apellido,
    perfil.email,
    esConductor ? perfil.rut : null,
    esConductor ? Number(perfil.banco_id) : null,
    esConductor ? perfil.numero_cuenta : null,
    esConductor ? Number(perfil.tipo_cuenta) : null,
    // El prefijo país va pegado al número, como lo persiste el adaptador real.
    Number(`${PREFIJO_PAIS}${perfil.celular}`),
    CODIGO_PAIS,
    Number(perfil.empresa_id),
    ES_VIGENTE,
    ahora,
  );
}

function insertarPreferencia(bd, { uuid, sentido, tramo }) {
  bd.prepare(
    `INSERT INTO preferencia_persona_capturada (
       captura_uuid, captura_perfil_uuid, tipo_viaje,
       origen_direccion, origen_latitud, origen_longitud,
       destino_direccion, latitud_trabajo, longitud_trabajo,
       captura_origen_direccion_exacta, captura_destino_direccion_exacta
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    uuid,
    sentido,
    tramo.origen.direccion,
    coordenada(tramo.origen.latitud),
    coordenada(tramo.origen.longitud),
    tramo.destino.direccion,
    coordenada(tramo.destino.latitud),
    coordenada(tramo.destino.longitud),
    direccionExacta(tramo.origen),
    direccionExacta(tramo.destino),
  );
}

/**
 * Las coordenadas se persisten como texto, exactamente como llegaron.
 *
 * Un cliente que no pasó por la interfaz puede mandarlas como número; en ese
 * caso se convierten aquí, de modo que la columna nunca mezcle tipos. El
 * esquema es STRICT y rechazaría el número de todas formas.
 */
const coordenada = (valor) => String(valor);

/**
 * La dirección sin recortar. Si el cliente no mandó la copia exacta, se usa la
 * que sí mandó: es mejor tener la misma dos veces que tener la columna vacía.
 */
const direccionExacta = (extremo) => extremo.direccionExacta ?? extremo.direccion;

function insertarRuta(bd, { uuid, sentido, tramo, ahora }) {
  bd.prepare(
    `INSERT INTO ruta_capturada (
       captura_uuid, captura_perfil_uuid, captura_tipo_viaje,
       txt_origen, origen_latitud, origen_longitud,
       txt_destino, destino_latitud, destino_longitud, fecha_creacion,
       captura_origen_direccion_exacta, captura_destino_direccion_exacta
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    uuid,
    sentido,
    tramo.origen.direccion,
    coordenada(tramo.origen.latitud),
    coordenada(tramo.origen.longitud),
    tramo.destino.direccion,
    coordenada(tramo.destino.latitud),
    coordenada(tramo.destino.longitud),
    ahora,
    direccionExacta(tramo.origen),
    direccionExacta(tramo.destino),
  );
}

/** `true` si el email ya fue capturado en esta instalación. */
export function emailYaCapturado(bd, email) {
  return Boolean(
    bd
      .prepare("SELECT 1 FROM usuario_empresa_capturado WHERE email = ?")
      .get(String(email).trim()),
  );
}

/**
 * `true` si el celular ya fue capturado en esta instalación.
 *
 * Se compara con el prefijo país incluido, que es como se guarda.
 *
 * IMPORTANTE: la comprobación es contra ESTA base local. El proyecto no puede
 * consultar `tellevoappdb`, así que un celular que ya exista allá solo se
 * detectará al volcar, donde `core-empresas` lo rechaza con CELULAR_DUPLICADO.
 */
export function celularYaCapturado(bd, celular) {
  const numero = Number(`${PREFIJO_PAIS}${String(celular ?? "").trim()}`);
  if (!Number.isFinite(numero)) return false;

  return Boolean(
    bd.prepare("SELECT 1 FROM usuario_empresa_capturado WHERE celular = ?").get(numero),
  );
}

/**
 * Duplicados que advierten sin bloquear.
 *
 * Queda solo el RUT: un RUT repetido puede ser un tipeo que el operador quiere
 * confirmar antes de decidir. Email y celular, en cambio, identifican a la
 * persona y se rechazan.
 */
export function buscarAdvertencias(bd, { rut }) {
  const advertencias = [];

  const rutLimpio = String(rut ?? "").trim();
  if (
    rutLimpio !== "" &&
    bd.prepare("SELECT 1 FROM usuario_empresa_capturado WHERE rut = ?").get(rutLimpio)
  ) {
    advertencias.push("Ese RUT ya fue capturado en esta instalación.");
  }

  return advertencias;
}

export function listarPerfiles(bd) {
  return bd
    .prepare(
      `SELECT captura_uuid, captura_tipo_perfil, captura_fecha,
              name, lastname, email
         FROM usuario_empresa_capturado
        ORDER BY captura_fecha DESC`,
    )
    .all();
}

/** Perfil con sus dos tramos, agrupados por sentido. */
export function obtenerPerfil(bd, uuid) {
  const perfil = bd
    .prepare("SELECT * FROM usuario_empresa_capturado WHERE captura_uuid = ?")
    .get(uuid);

  if (!perfil) return null;

  const tramos =
    perfil.captura_tipo_perfil === "pasajero"
      ? leerTramosPasajero(bd, uuid)
      : leerTramosConductor(bd, uuid);

  return { perfil, tramos };
}

function leerTramosPasajero(bd, uuid) {
  return bd
    .prepare(
      `SELECT tipo_viaje AS sentido,
              origen_direccion AS origen, origen_latitud, origen_longitud,
              destino_direccion AS destino,
              latitud_trabajo AS destino_latitud,
              longitud_trabajo AS destino_longitud
         FROM preferencia_persona_capturada
        WHERE captura_perfil_uuid = ?
        ORDER BY tipo_viaje`,
    )
    .all(uuid);
}

function leerTramosConductor(bd, uuid) {
  return bd
    .prepare(
      `SELECT captura_tipo_viaje AS sentido,
              txt_origen AS origen, origen_latitud, origen_longitud,
              txt_destino AS destino, destino_latitud, destino_longitud
         FROM ruta_capturada
        WHERE captura_perfil_uuid = ?
        ORDER BY captura_tipo_viaje`,
    )
    .all(uuid);
}
