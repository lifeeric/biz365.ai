# Multi-stage Dockerfile for Biz365 Backend
# Stage 1: Dependencies
FROM node:20-alpine AS deps
WORKDIR /app

# Install system dependencies
RUN apk add --no-cache libc6-compat

# Copy package files
COPY package.json package-lock.json* ./

# Install all dependencies (including devDependencies for build)
ENV NODE_ENV=development
RUN npm ci --only=production=false

# Stage 2: Build
FROM node:20-alpine AS build
WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Install TypeScript globally for build
RUN npm install -g typescript

# Verify TypeScript installation
RUN tsc --version

# Build the application
RUN npm run build

# Stage 3: Runtime
FROM node:20-alpine AS runtime
WORKDIR /app

# Set production environment
ENV NODE_ENV=production

# Copy package files
COPY package.json package-lock.json* ./

# Copy production dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Remove dev dependencies to reduce image size
RUN npm prune --omit=dev

# Copy built application from build stage
COPY --from=build /app/dist ./dist

# Copy migrations directory for auto-migration system
COPY migrations ./migrations

# Copy scripts directory directly from source (not from build stage)
COPY scripts ./scripts

# Make scripts executable
RUN chmod +x ./scripts/*.sh

# Create logs directory
RUN mkdir -p /app/logs

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Change ownership of app directory
RUN chown -R nodejs:nodejs /app
USER nodejs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start the application
CMD ["node", "dist/start.js"]