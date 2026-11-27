# =========================================================
# ShopEase — all-in-one image
# Builds the React frontend, then serves it from the Express backend.
# Includes an embedded MariaDB so `docker run` works without docker-compose.
# The bundled SQL files initialize the lab database on first start.
# =========================================================

# ---------- Build frontend ----------
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ---------- Install backend dependencies ----------
FROM node:20-alpine AS backend-deps

WORKDIR /app/backend

COPY backend/package*.json ./
RUN npm ci --omit=dev

# ---------- Runtime ----------
FROM node:20-alpine

# MariaDB is bundled so the image is self-contained. When DB_HOST points to an
# external MySQL (e.g. docker-compose `db` service), the embedded server is
# skipped and the external database is used.
RUN apk add --no-cache mariadb mariadb-client

ENV NODE_ENV=production \
    PORT=8000 \
    HOST=0.0.0.0 \
    DB_HOST=127.0.0.1 \
    DB_PORT=3306 \
    DB_USER=shopease_lab \
    DB_PASSWORD=LabPass123! \
    DB_NAME=shopease_lab \
    DB_SETUP_USER=shopease_setup \
    DB_SETUP_PASSWORD=SetupPass123! \
    JWT_SECRET=shopease-lab-secret

WORKDIR /app

COPY --from=backend-deps /app/backend/node_modules ./backend/node_modules
COPY backend/ ./backend
COPY --from=frontend-build /app/frontend/dist ./frontend/dist
COPY database/mysql/ ./database/mysql/
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh && mkdir -p /run/mysqld

WORKDIR /app/backend
EXPOSE 8000 3306

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8000/api/challenges || exit 1

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]
