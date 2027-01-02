# Production container for CAD MASTER with optional native LibreDWG writer (`dwgwrite`).
FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps || npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# Install LibreDWG CLI tools when available in apt so `/api/export-dwg` produces genuine binary DWG files.
RUN apt-get update \
  && (apt-get install -y --no-install-recommends libredwg-tools || true) \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps || npm install --omit=dev --legacy-peer-deps
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.ts ./server.ts

# Optional overrides if custom converter binaries are mounted:
# ENV DWGWRITE_PATH=/usr/bin/dwgwrite
# ENV ODA_PATH=/opt/ODAFileConverter/ODAFileConverter

EXPOSE 3000
CMD ["npx", "tsx", "server.ts"]
