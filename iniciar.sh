#!/usr/bin/env bash
#
# Arranca la captura de perfiles en esta máquina.
#
# Hace lo que el README pide a mano: comprueba Node, instala dependencias si
# faltan, prepara el .env la primera vez, construye el bundle si no está o si el
# código cambió, y levanta el servidor.
#
# Uso:
#   ./iniciar.sh              arranca (construyendo si hace falta)
#   ./iniciar.sh --recompilar fuerza reconstruir el bundle
#   ./iniciar.sh --sin-abrir  no abre el navegador
#   ./iniciar.sh --ayuda

set -euo pipefail

PROYECTO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROYECTO"

NODE_MINIMO_MAYOR=22
NODE_MINIMO_MENOR=5

RECOMPILAR=0
ABRIR=1

rojo()  { printf '\033[31m%s\033[0m\n' "$*"; }
verde() { printf '\033[32m%s\033[0m\n' "$*"; }
ambar() { printf '\033[33m%s\033[0m\n' "$*"; }
paso()  { printf '\033[1m==>\033[0m %s\n' "$*"; }

ayuda() {
  sed -n '3,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
  exit 0
}

for argumento in "$@"; do
  case "$argumento" in
    --recompilar) RECOMPILAR=1 ;;
    --sin-abrir)  ABRIR=0 ;;
    --ayuda|-h)   ayuda ;;
    *)
      rojo "Opción desconocida: $argumento"
      echo "Corre './iniciar.sh --ayuda' para ver las opciones."
      exit 1
      ;;
  esac
done

# --- 1. Node ---------------------------------------------------------------
# La versión no es un capricho: node:sqlite aparece en la 22.5 y es lo que usa
# la persistencia. Se comprueba aquí para no fallar más adelante con un
# ERR_UNKNOWN_BUILTIN_MODULE que no dice nada.

if ! command -v node > /dev/null 2>&1; then
  rojo "No encuentro Node en esta máquina."
  echo "Instala Node ${NODE_MINIMO_MAYOR}.${NODE_MINIMO_MENOR} o superior (recomendado: 24) y vuelve a intentarlo."
  exit 1
fi

VERSION_NODE="$(node --version | sed 's/^v//')"
MAYOR="${VERSION_NODE%%.*}"
RESTO="${VERSION_NODE#*.}"
MENOR="${RESTO%%.*}"

if [ "$MAYOR" -lt "$NODE_MINIMO_MAYOR" ] ||
   { [ "$MAYOR" -eq "$NODE_MINIMO_MAYOR" ] && [ "$MENOR" -lt "$NODE_MINIMO_MENOR" ]; }; then
  rojo "Node $VERSION_NODE es demasiado antiguo."
  echo "Se necesita ${NODE_MINIMO_MAYOR}.${NODE_MINIMO_MENOR} o superior: el proyecto usa el módulo node:sqlite,"
  echo "que aparece en esa versión. Con nvm: nvm install 24 && nvm use 24"
  exit 1
fi

paso "Node $VERSION_NODE"

# --- 2. Dependencias -------------------------------------------------------

if [ ! -d node_modules ]; then
  paso "Instalando dependencias (solo esta vez)…"
  npm install --no-fund --no-audit
fi

# --- 3. Configuración ------------------------------------------------------

if [ ! -f .env ]; then
  paso "Creando .env desde .env.example"
  cp .env.example .env
  echo
  ambar "Falta poner la clave de Google Maps en .env"
  echo "  Sin ella no se pueden capturar direcciones y no se podrá guardar ningún perfil."
  echo "  Edita el archivo:  \$EDITOR $PROYECTO/.env"
  echo "  y llena:           CAPTURA_GOOGLE_MAPS_API_KEY=..."
  echo
  echo "Aprovecha de poner también CAPTURA_INSTALACION con un nombre para esta máquina:"
  echo "es lo único que después permite saber de qué notebook vino cada registro."
  exit 1
fi

# Se leen solo para los mensajes de abajo; el servidor lee el .env por su cuenta
# con --env-file-if-exists.
set -a
# shellcheck disable=SC1091
. ./.env
set +a

if [ -z "${CAPTURA_GOOGLE_MAPS_API_KEY:-}" ]; then
  ambar "AVISO: .env no tiene CAPTURA_GOOGLE_MAPS_API_KEY."
  echo "  La aplicación arranca igual, pero no se podrá capturar ninguna dirección."
  echo
fi

if [ "${CAPTURA_INSTALACION:-}" = "notebook-sin-nombre" ] || [ -z "${CAPTURA_INSTALACION:-}" ]; then
  ambar "AVISO: esta instalación no tiene nombre propio (CAPTURA_INSTALACION)."
  echo "  Si vas a usar varias máquinas, ponle uno: es lo que distingue los registros al juntarlos."
  echo
fi

PUERTO="${CAPTURA_PORT:-4500}"
HOST="${CAPTURA_HOST:-127.0.0.1}"
RUTA_BD="${CAPTURA_DB_PATH:-datos/captura.db}"

# --- 4. Bundle -------------------------------------------------------------
# Se reconstruye si no existe, si se pidió, o si algún fuente es más nuevo que
# el bundle: evita quedarse mirando una versión vieja sin darse cuenta.

BUNDLE=dist/index.html
NECESITA_BUILD=0

if [ ! -f "$BUNDLE" ] || [ "$RECOMPILAR" -eq 1 ]; then
  NECESITA_BUILD=1
elif [ -n "$(find src compartido index.html vite.config.js -newer "$BUNDLE" 2>/dev/null | head -1)" ]; then
  paso "El código cambió desde el último build"
  NECESITA_BUILD=1
fi

if [ "$NECESITA_BUILD" -eq 1 ]; then
  paso "Construyendo la página…"
  npm run build
fi

# --- 5. Arranque -----------------------------------------------------------

DIRECCION="http://${HOST}:${PUERTO}"

echo
verde "Captura de perfiles lista"
echo "  Dirección:    $DIRECCION"
echo "  Instalación:  ${CAPTURA_INSTALACION:-sin-etiqueta}"
echo "  Base de datos: $RUTA_BD"
if [ "$HOST" = "127.0.0.1" ]; then
  echo "  Alcance:      solo esta máquina"
else
  ambar "  Alcance:      $HOST — accesible desde la red. Recuerda que los datos incluyen RUT y cuentas bancarias."
fi
echo
echo "Para detener: Ctrl+C"
echo

if [ "$ABRIR" -eq 1 ] && command -v xdg-open > /dev/null 2>&1; then
  # El navegador se abre en segundo plano tras un respiro, para que el servidor
  # alcance a estar escuchando.
  ( sleep 2 && xdg-open "$DIRECCION" > /dev/null 2>&1 || true ) &
fi

exec npm start
