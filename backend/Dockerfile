# Dockerfile for Nawaah Backend - Multi-stage with Development Support

# Development stage
FROM node:22-alpine AS development

# Install system dependencies for development
RUN apk add --no-cache curl sqlite

# Set the working directory
WORKDIR /usr/src/app

# Copy package files
COPY backend/package*.json ./

# Install all dependencies including dev dependencies
RUN npm install

# Copy source code and prisma schema
COPY backend/ .

# Generate Prisma client
RUN npx prisma generate

# Create data directory
RUN mkdir -p ../data

# Expose the port
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:3001/health || exit 1

# Default command for development
CMD ["npm", "run", "dev"]

# Build stage
FROM node:22-alpine AS builder

# Set the working directory
WORKDIR /usr/src/app

# Copy package files
COPY backend/package*.json ./

# Install dependencies
RUN npm install

# Copy source code and prisma schema
COPY backend/ .

# Generate Prisma client
RUN npx prisma generate

# Build the TypeScript code
RUN npm run build

# Production stage
FROM node:22-alpine AS production

# Install security updates and runtime dependencies
RUN apk update && apk upgrade && apk add --no-cache dumb-init curl

# Create app user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Set the working directory
WORKDIR /usr/src/app

# Copy package files
COPY backend/package*.json ./

# Install only production dependencies
RUN npm install --only=production && npm cache clean --force

# Copy built application from builder stage
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /usr/src/app/prisma ./prisma

# Change ownership to nodejs user
RUN chown -R nodejs:nodejs /usr/src/app

# Switch to non-root user
USER nodejs

# Expose the port
EXPOSE 3001

# Add healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) })"

# Use a shell command as entrypoint instead of a script file
ENTRYPOINT ["sh", "-c", "echo '🗄️  Initializing database...' && npx prisma migrate deploy && if [ \"$SEED_DATABASE\" = \"true\" ] || [ \"$NODE_ENV\" = \"development\" ]; then echo '🌱 Seeding database...' && (node dist/scripts/seed.js || echo 'ℹ️  Seeding skipped (data already exists)'); fi && echo '🚀 Starting application server...' && node dist/server.js"]
