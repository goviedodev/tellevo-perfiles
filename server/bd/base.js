/**
 * Apertura de la base local.
 *
 * Se usa `node:sqlite` de la biblioteca estándar y no `better-sqlite3`: este
 * proyecto se instala en máquinas que no están preparadas, y un módulo nativo
 * sin binario precompilado exige node-gyp y un toolchain de C++. El precio es
 * exigir Node >= 22.5.
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { aplicarEsquema } from "./esquema.js";
import { sembrarCatalogos } from "./catalogos.js";

/**
 * Abre (creando si hace falta) la base, aplica el esquema y siembra catálogos.
 *
 * @param {{rutaBd: string, raiz: string}} configuracion
 * @returns {DatabaseSync}
 */
export function abrirBaseDeDatos(configuracion) {
  fs.mkdirSync(path.dirname(configuracion.rutaBd), { recursive: true });

  const bd = new DatabaseSync(configuracion.rutaBd);
  prepararBaseDeDatos(bd, configuracion.raiz);
  return bd;
}

/** Abre una base en memoria ya preparada. Para los tests. */
export function abrirBaseEnMemoria(raiz) {
  const bd = new DatabaseSync(":memory:");
  prepararBaseDeDatos(bd, raiz);
  return bd;
}

function prepararBaseDeDatos(bd, raiz) {
  aplicarEsquema(bd);
  sembrarCatalogos(bd, raiz);
}
