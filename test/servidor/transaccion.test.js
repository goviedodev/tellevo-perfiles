import test from "node:test";
import assert from "node:assert/strict";

import { baseDePrueba, perfilConductor, perfilPasajero, tramosValidos } from "./ayudas.js";
import { guardarPerfil } from "../../server/bd/perfiles.js";

/**
 * El fallo se provoca rompiendo el segundo tramo después de que el primero ya
 * se escribió: es el momento exacto en que una escritura sin transacción
 * dejaría un perfil con un solo tramo.
 */
function tramosQueFallanEnLaVuelta() {
  const tramos = tramosValidos();
  tramos.VUELTA.destino = { ...tramos.VUELTA.destino, latitud: null };
  return tramos;
}

test("si falla el segundo tramo, el perfil tampoco queda guardado", () => {
  const bd = baseDePrueba();

  assert.throws(() =>
    guardarPerfil(bd, {
      tipoPerfil: "conductor",
      perfil: perfilConductor(),
      tramos: tramosQueFallanEnLaVuelta(),
      instalacion: "prueba",
    }),
  );

  assert.equal(bd.prepare("SELECT COUNT(*) AS n FROM usuario_empresa_capturado").get().n, 0);
  assert.equal(
    bd.prepare("SELECT COUNT(*) AS n FROM ruta_capturada").get().n,
    0,
    "el primer tramo, que sí se había escrito, se deshace con el resto",
  );
});

test("lo mismo para el pasajero", () => {
  const bd = baseDePrueba();

  assert.throws(() =>
    guardarPerfil(bd, {
      tipoPerfil: "pasajero",
      perfil: perfilPasajero(),
      tramos: tramosQueFallanEnLaVuelta(),
      instalacion: "prueba",
    }),
  );

  assert.equal(bd.prepare("SELECT COUNT(*) AS n FROM usuario_empresa_capturado").get().n, 0);
  assert.equal(bd.prepare("SELECT COUNT(*) AS n FROM preferencia_persona_capturada").get().n, 0);
});

test("tras un fallo la base sigue usable: el alta siguiente funciona", () => {
  const bd = baseDePrueba();

  assert.throws(() =>
    guardarPerfil(bd, {
      tipoPerfil: "conductor",
      perfil: perfilConductor(),
      tramos: tramosQueFallanEnLaVuelta(),
      instalacion: "prueba",
    }),
  );

  const resultado = guardarPerfil(bd, {
    tipoPerfil: "conductor",
    perfil: perfilConductor(),
    tramos: tramosValidos(),
    instalacion: "prueba",
  });

  assert.ok(resultado.captura_uuid);
  assert.equal(bd.prepare("SELECT COUNT(*) AS n FROM ruta_capturada").get().n, 2);
});
