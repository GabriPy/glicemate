# syntax=docker/dockerfile:1
# Immagine del frontend Glicemate: build statica Vite servita da Caddy,
# che fa anche da reverse proxy verso l'API. Build dal contesto radice.

# --- Stage base: dipendenze del monorepo -----------------------------------
FROM node:22-slim AS base
ENV NODE_ENV=development
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci

# --- Stage di build: genera i file statici ---------------------------------
FROM base AS build
COPY apps/web ./apps/web
RUN npm run build --workspace @glicemate/web

# --- Stage di sviluppo: server Vite con hot reload -------------------------
FROM base AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--workspace", "@glicemate/web", "--", "--host"]

# --- Stage di runtime: Caddy serve gli statici + proxy /api -----------------
FROM caddy:2-alpine AS runtime
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
EXPOSE 80 443
