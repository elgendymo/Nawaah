# Docker Deployment Guide for Nawaah

This guide explains how to build, deploy, and share the Nawaah application using Docker.

## Quick Start

### 1. Build and Run Locally

```bash
# Build the Docker images
./scripts/build-docker.sh

# Set up production environment
cp .env.prod.template .env.prod
# Edit .env.prod with your configuration

# Deploy the application
./scripts/deploy.sh --build
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001

### 2. Build for Sharing

```bash
# Build images with a specific version
./scripts/build-docker.sh v1.0.0

# Save images for sharing
docker save nawaah-backend:v1.0.0 | gzip > nawaah-backend-v1.0.0.tar.gz
docker save nawaah-frontend:v1.0.0 | gzip > nawaah-frontend-v1.0.0.tar.gz
```

### 3. Load and Run Shared Images

On another machine:

```bash
# Load the images
docker load < nawaah-backend-v1.0.0.tar.gz
docker load < nawaah-frontend-v1.0.0.tar.gz

# Set up environment
cp .env.prod.template .env.prod
# Edit .env.prod with your configuration

# Run the application
docker-compose -f docker-compose.prod.yml up -d
```

## Docker Images

### Production-Ready Features

- **Multi-stage builds**: Optimized image sizes
- **Security**: Non-root user, security updates
- **Health checks**: Built-in health monitoring
- **Signal handling**: Proper process management with dumb-init
- **Minimal attack surface**: Only production dependencies

### Image Details

| Component | Base Image | Final Size | Features |
|-----------|------------|------------|----------|
| Backend   | node:18-alpine | ~150MB | TypeScript compiled, Prisma client |
| Frontend  | node:18-alpine | ~120MB | Next.js standalone build |

## Environment Configuration

### Required Environment Variables

Copy `.env.prod.template` to `.env.prod` and configure:

```bash
# Database Configuration
DATABASE_URL=your_production_database_url_here

# JWT Secret (generate a strong secret key)
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production

# Supabase Configuration (if using Supabase)
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key

# API Configuration
NEXT_PUBLIC_API_URL=http://your-backend-domain:3001
```

### Generating Secure JWT Secret

```bash
# Generate a secure JWT secret
openssl rand -base64 32
```

## Deployment Options

### Option 1: Local Development

```bash
# Development with hot reload
docker-compose up -d

# Production-like environment
docker-compose -f docker-compose.prod.yml up -d
```

### Option 2: Registry Deployment

```bash
# Set your Docker registry
export DOCKER_REGISTRY="your-registry.com/username"

# Build and push to registry
./scripts/build-docker.sh v1.0.0

# On deployment server
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d
```

### Option 3: Cloud Platforms

#### Docker Hub

```bash
# Tag for Docker Hub
docker tag nawaah-backend:latest username/nawaah-backend:latest
docker tag nawaah-frontend:latest username/nawaah-frontend:latest

# Push to Docker Hub
docker push username/nawaah-backend:latest
docker push username/nawaah-frontend:latest
```

#### AWS ECR

```bash
# Login to ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin 123456789012.dkr.ecr.us-east-1.amazonaws.com

# Tag and push
docker tag nawaah-backend:latest 123456789012.dkr.ecr.us-east-1.amazonaws.com/nawaah-backend:latest
docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/nawaah-backend:latest
```

## Monitoring and Maintenance

### Health Checks

Both services include health checks:

```bash
# Check service health
docker-compose -f docker-compose.prod.yml ps

# View health check logs
docker inspect --format='{{json .State.Health}}' nawaah-backend-1
```

### Logs

```bash
# View all logs
docker-compose -f docker-compose.prod.yml logs -f

# View specific service logs
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f frontend
```

### Updates

```bash
# Update application
./scripts/deploy.sh --build

# Update with new images
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d
```

## Troubleshooting

### Common Issues

1. **Port conflicts**: Change ports in docker-compose.prod.yml
2. **Database connection**: Verify DATABASE_URL in .env.prod
3. **API connectivity**: Check NEXT_PUBLIC_API_URL configuration
4. **Permission errors**: Ensure Docker daemon is running

### Debug Commands

```bash
# Check running containers
docker ps

# Execute shell in container
docker exec -it nawaah-backend-1 sh

# Check container logs
docker logs nawaah-backend-1

# Check resource usage
docker stats
```

### Performance Tuning

```bash
# Limit container resources
docker-compose -f docker-compose.prod.yml up -d --scale backend=2

# Monitor resource usage
docker stats nawaah-backend-1 nawaah-frontend-1
```

## Security Considerations

- Images run as non-root user
- Regular security updates included
- Environment variables for secrets
- Health checks for monitoring
- Minimal base images (Alpine Linux)

## File Sharing

### Creating Portable Images

```bash
# Create distributable archives
docker save nawaah-backend:latest nawaah-frontend:latest | gzip > nawaah-complete.tar.gz

# Load on target system
docker load < nawaah-complete.tar.gz
```

### Transfer Methods

1. **File sharing**: Upload .tar.gz files to cloud storage
2. **Registry**: Push to Docker Hub or private registry
3. **USB/Network**: Direct file transfer

## Support

For issues or questions:
1. Check the logs: `docker-compose -f docker-compose.prod.yml logs`
2. Verify environment configuration
3. Ensure all required ports are available
4. Check Docker daemon status
