/**
 * Punto de entrada del proceso: comprueba el entorno, abre la base y levanta el
 * servidor. Un solo proceso sirve la API y el bundle de React.
 */
import { leerConfiguracion } from "./configuracion.js";
import { verificarVersionNode, verificarClaveMaps } from "./arranque.js";
import { abrirBaseDeDatos } from "./bd/base.js";
import { crearAplicacion } from "./app.js";

const configuracion = leerConfiguracion();

const versionNode = verificarVersionNode();
if (!versionNode.ok) {
  console.error(`[captura-perfiles] ${versionNode.mensaje}`);
  process.exit(1);
}

const claveMaps = verificarClaveMaps(configuracion.claveGoogleMaps);
if (!claveMaps.ok) {
  console.warn(`[captura-perfiles] AVISO: ${claveMaps.mensaje}`);
}

const bd = abrirBaseDeDatos(configuracion);
const aplicacion = crearAplicacion({ bd, configuracion });

aplicacion.listen(configuracion.puerto, configuracion.host, () => {
  console.log(
    `[captura-perfiles] Escuchando en http://${configuracion.host}:${configuracion.puerto}`,
  );
  console.log(`[captura-perfiles] Instalación: ${configuracion.instalacion}`);
  console.log(`[captura-perfiles] Base de datos: ${configuracion.rutaBd}`);
});
