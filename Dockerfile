# MedScript OPD - Production Container
FROM node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS builder

WORKDIR /app

# Install build dependencies for better-sqlite3
RUN apk add --no-cache python3 make g++

COPY package*.json ./
# postinstall runs scripts/ensure-runtime-symlinks.js, so make scripts
# available before installing dependencies.
COPY scripts ./scripts
RUN npm ci

COPY . .
RUN npm run build

# Runner stage
FROM node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV PHI_PER_RECORD_DEK=true

# Install runtime dependencies for SQLite and TLS certificate generation
RUN apk add --no-cache su-exec bash openssl

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/.nvmrc ./
COPY --from=builder /app/server.js ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/next.config.ts ./
COPY --from=builder /app/tsconfig.json ./

# Create data, backup, certificate, and security directories
RUN mkdir -p /app/data /app/backups /app/certificates /app/security && chmod 700 /app/backups /app/security

ENV DATABASE_PATH=/app/data/sqlite.db

EXPOSE 3000

CMD ["sh", "-c", "if [ ! -f $DATABASE_PATH ]; then npx --no-install tsx -e \"import('./src/db/index.js').then(() => process.exit(0))\"; fi && npx --no-install tsx scripts/boot-security-check.ts && npm run start"]
