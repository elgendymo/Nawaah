#!/bin/bash

# Nawaah Application - Docker Build and Deploy Script
# This script builds production-ready Docker images that can be shared and deployed

set -e

echo "🚀 Building Nawaah Application Docker Images"

# Configuration
APP_NAME="nawaah"
VERSION=${1:-"latest"}
REGISTRY=${DOCKER_REGISTRY:-""}

# Build backend image
echo "📦 Building backend image..."
docker build -t ${APP_NAME}-backend:${VERSION} -f backend/Dockerfile .

# Build frontend image
echo "📦 Building frontend image..."
docker build -t ${APP_NAME}-frontend:${VERSION} -f frontend/Dockerfile .

# Tag images for registry if registry is provided
if [ ! -z "$REGISTRY" ]; then
    echo "🏷️  Tagging images for registry: $REGISTRY"
    docker tag ${APP_NAME}-backend:${VERSION} ${REGISTRY}/${APP_NAME}-backend:${VERSION}
    docker tag ${APP_NAME}-frontend:${VERSION} ${REGISTRY}/${APP_NAME}-frontend:${VERSION}

    echo "📤 Pushing images to registry..."
    docker push ${REGISTRY}/${APP_NAME}-backend:${VERSION}
    docker push ${REGISTRY}/${APP_NAME}-frontend:${VERSION}

    echo "✅ Images pushed to registry!"
    echo "Backend: ${REGISTRY}/${APP_NAME}-backend:${VERSION}"
    echo "Frontend: ${REGISTRY}/${APP_NAME}-frontend:${VERSION}"
else
    echo "✅ Images built locally!"
    echo "Backend: ${APP_NAME}-backend:${VERSION}"
    echo "Frontend: ${APP_NAME}-frontend:${VERSION}"
fi

# Show image sizes
echo "📊 Image sizes:"
docker images | grep ${APP_NAME}

echo ""
echo "🎉 Build complete!"
echo ""
echo "To run the application:"
echo "  docker-compose -f docker-compose.prod.yml up -d"
echo ""
echo "To save images for sharing:"
echo "  docker save ${APP_NAME}-backend:${VERSION} | gzip > nawaah-backend-${VERSION}.tar.gz"
echo "  docker save ${APP_NAME}-frontend:${VERSION} | gzip > nawaah-frontend-${VERSION}.tar.gz"
echo ""
echo "To load images on another machine:"
echo "  docker load < nawaah-backend-${VERSION}.tar.gz"
echo "  docker load < nawaah-frontend-${VERSION}.tar.gz"
