# ---------- deps: install all node modules ----------
FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
RUN npm ci

# ---------- build: compile TS -> dist ----------
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# Copy EVERYTHING (don't assume src/ or scripts/ exist)
COPY . .
# Build should emit to ./dist (ensure your package.json "build" compiles TS)
RUN npm run build

# ---------- runtime: slim node with prod deps + dist ----------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Install only production deps in final image
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# Bring compiled app only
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