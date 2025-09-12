# ---------- deps ----------
FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
# Uses your committed lockfile
RUN npm ci

# ---------- build ----------
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- runtime ----------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Copy package manifests for tooling (optional)
COPY package.json package-lock.json* ./
# Reuse already-installed modules from deps…
COPY --from=deps /app/node_modules ./node_modules
# …then drop dev deps to slim image
RUN npm prune --omit=dev
# ship compiled code only
COPY --from=build /app/dist ./dist

# Copy database migrations and scripts if they exist
COPY --from=build /app/db ./db
COPY --from=build /app/scripts ./scripts

# Make startup script executable if it exists
RUN if [ -f "./scripts/start.sh" ]; then chmod +x ./scripts/start.sh; fi

# Create logs directory
RUN mkdir -p /app/logs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start the application (use start.sh if it exists, otherwise direct node)
CMD if [ -f "./scripts/start.sh" ]; then ./scripts/start.sh; else node dist/server.js; fi