# ---------- deps ----------
FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
# Force install all dependencies including devDependencies regardless of NODE_ENV
ENV NODE_ENV=development
RUN npm ci

# ---------- build ----------
FROM node:20-alpine AS build
WORKDIR /app
# Set NODE_ENV to development for build stage to ensure devDependencies are available
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Install TypeScript globally and ensure it's available for build
RUN npm install -g typescript
# Verify TypeScript is available
RUN tsc --version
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

# Copy scripts directory (it exists)
COPY --from=build /app/scripts ./scripts

# Make scripts executable
RUN chmod +x ./scripts/*.sh 2>/dev/null || true

# Create logs directory
RUN mkdir -p /app/logs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start the application (use start.sh if it exists, otherwise direct node)
CMD if [ -f "./scripts/start.sh" ]; then ./scripts/start.sh; else node dist/server.js; fi