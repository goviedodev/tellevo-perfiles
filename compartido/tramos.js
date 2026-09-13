/**
 * Reglas de los sentidos IDA y VUELTA.
 *
 * UNA VUELTA ES LA IDA INVERTIDA
 *
 * Cuando el operador pasa a la VUELTA sin haberla completado, hereda de la IDA
 * CRUZADO: origen ← destino, destino ← origen.
 *
 * Es literalmente la corrección de BUG-016 en autowebapp, donde la herencia
 * campo a campo (origen → origen) hacía que la pestaña VUELTA ofreciera la ida
 * otra vez. El comentario del código original delataba que nunca fue una
 * decisión de negocio: la copia existía para "evitar que el mapa quede en
 * blanco". Un parche visual que no miró la semántica del dominio.
 *
 * La herencia se aplica UNA SOLA VEZ, cuando el sentido de destino está vacío.
 * Una VUELTA que el operador ya tocó no se pisa.
 */

export const TRAMO_VACIO = Object.freeze({ origen: null, destino: null });

/** `true` si el tramo no tiene ninguna dirección puesta. */
export function tramoVacio(tramo) {
  return !tramo || (!tramo.origen && !tramo.destino);
}

/**
 * Un tramo dado vuelta: su origen es el destino del otro, y viceversa.
 *
 * Función pura, no muta el tramo de entrada.
 */
export function invertirTramo(tramo) {
  return {
    origen: tramo?.destino ?? null,
    destino: tramo?.origen ?? null,
  };
}

/**
 * Propuesta de VUELTA a partir de la IDA. Función pura: devuelve un tramo nuevo.
 *
 * Solo propone si la vuelta está vacía. Una vuelta que el operador ya tocó es
 * suya: los dos sentidos son independientes.
 *
 * @param {object} ida tramo de ida
 * @param {object} vuelta tramo de vuelta actual
 * @returns {object} el tramo de vuelta que corresponde mostrar
 */
export function proponerVuelta(ida, vuelta) {
  if (!tramoVacio(vuelta)) return vuelta;
  if (tramoVacio(ida)) return vuelta ?? { ...TRAMO_VACIO };

  return invertirTramo(ida);
}
