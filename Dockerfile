# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Etapa 1: construir el bundle de React con Vite.
# Node 24: `node:sqlite` viene sin bandera experimental (en 22.x < 22.13 la
# exige y el script `start` no la pasa).
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY vite.config.js index.html ./
COPY src ./src
COPY compartido ./compartido

RUN npm run build

# ---------------------------------------------------------------------------
# Etapa 2: imagen de ejecución. Solo dependencias de producción (express) más
# el bundle ya construido. Sin Vite, sin toolchain de tests.
# ---------------------------------------------------------------------------
FROM node:24-alpine AS runtime

ENV NODE_ENV=production

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY compartido ./compartido
COPY datos/catalogos.json ./datos/catalogos.json
COPY --from=build /app/dist ./dist

# La base SQLite vive aquí; en compose se monta como volumen para que
# sobreviva a reconstrucciones de la imagen.
RUN mkdir -p /app/datos && chown -R node:node /app
VOLUME ["/app/datos"]

# Dentro del contenedor hay que escuchar en todas las interfaces, si no el
# puerto publicado no llega al proceso.
ENV CAPTURA_HOST=0.0.0.0 \
    CAPTURA_PORT=4500 \
    CAPTURA_DB_PATH=/app/datos/captura.db

EXPOSE 4500

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4500/api/salud >/dev/null || exit 1

CMD ["node", "server/index.js"]
