/**
 * Configuración del proceso, leída del entorno una sola vez.
 *
 * Todo valor tiene un defecto utilizable salvo la clave de Google Maps, que no
 * se puede inventar. La ausencia de esa clave no impide arrancar: el servidor
 * sirve igual, avisa en el arranque y la interfaz lo repite, porque un fallo
 * silencioso recién al abrir un formulario es peor que uno ruidoso al inicio.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PUERTO_POR_DEFECTO = 4500;

export function leerConfiguracion(entorno = process.env) {
  const rutaBd = entorno.CAPTURA_DB_PATH || "datos/captura.db";

  return {
    raiz: RAIZ,
    rutaBd: path.isAbsolute(rutaBd) ? rutaBd : path.join(RAIZ, rutaBd),
    puerto: Number(entorno.CAPTURA_PORT) || PUERTO_POR_DEFECTO,
    host: entorno.CAPTURA_HOST || "127.0.0.1",
    instalacion: entorno.CAPTURA_INSTALACION || "sin-etiqueta",
    claveGoogleMaps: entorno.CAPTURA_GOOGLE_MAPS_API_KEY || null,
  };
}

/** Variable que hay que nombrar cuando falta la clave. */
export const VARIABLE_CLAVE_MAPS = "CAPTURA_GOOGLE_MAPS_API_KEY";
