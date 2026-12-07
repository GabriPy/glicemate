# syntax=docker/dockerfile:1
# Immagine dell'API Glicemate (Fastify + Drizzle). Build dal contesto radice
# del monorepo perche' usa i workspace npm.

# --- Stage base: installa le dipendenze dell'intero monorepo ---------------
FROM node:22-slim AS base
ENV NODE_ENV=development
WORKDIR /app

# npm ci valida l'intero package-lock: servono tutti i manifest dei workspace.
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci

# --- Stage di build: compila il TypeScript dell'API ------------------------
FROM base AS build
COPY apps/api ./apps/api
RUN npm run build --workspace @glicemate/api

# --- Stage di sviluppo: source montato a runtime, avvio con hot reload -----
FROM base AS dev
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--workspace", "@glicemate/api"]

# --- Stage di runtime: solo dipendenze di produzione + dist ----------------
FROM node:22-slim AS runtime
ARG APP_VERSION=0.1.0
ARG GIT_COMMIT=dev
ARG BUILD_TIME=
ENV NODE_ENV=production \
    APP_VERSION=${APP_VERSION} \
    GIT_COMMIT=${GIT_COMMIT} \
    BUILD_TIME=${BUILD_TIME}
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/apps/api/dist ./apps/api/dist
# Le migrazioni Drizzle devono essere presenti accanto al codice compilato.
COPY apps/api/drizzle ./apps/api/drizzle

ENV API_PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:3000/health || exit 1

USER node
CMD ["node", "apps/api/dist/index.js"]
