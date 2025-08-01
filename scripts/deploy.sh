#!/bin/bash

# Nawaah Application - Deployment Script
# This script helps deploy the Nawaah application in production

set -e

echo "🚀 Deploying Nawaah Application"

# Check if .env.prod exists
if [ ! -f ".env.prod" ]; then
    echo "⚠️  .env.prod file not found!"
    echo "Please copy .env.prod.template to .env.prod and fill in your values:"
    echo "  cp .env.prod.template .env.prod"
    echo "  nano .env.prod"
    exit 1
fi

# Load environment variables
export $(cat .env.prod | xargs)

# Stop any running containers
echo "🛑 Stopping existing containers..."
docker-compose -f docker-compose.prod.yml down --remove-orphans

# Pull or build images
if [ "$1" = "--build" ]; then
    echo "🔨 Building images..."
    docker-compose -f docker-compose.prod.yml build --no-cache
else
    echo "📥 Pulling images..."
    docker-compose -f docker-compose.prod.yml pull || true
fi

# Start the application
echo "🚀 Starting application..."
docker-compose -f docker-compose.prod.yml up -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be healthy..."
sleep 10

# Check service status
echo "📊 Service status:"
docker-compose -f docker-compose.prod.yml ps

# Show logs
echo "📜 Recent logs:"
docker-compose -f docker-compose.prod.yml logs --tail=20

echo ""
echo "✅ Deployment complete!"
echo ""
echo "🌐 Application should be available at:"
echo "   Frontend: http://localhost:3000"
echo "   Backend:  http://localhost:3001"
echo ""
echo "📋 Useful commands:"
echo "   View logs:     docker-compose -f docker-compose.prod.yml logs -f"
echo "   Stop app:      docker-compose -f docker-compose.prod.yml down"
echo "   Restart app:   docker-compose -f docker-compose.prod.yml restart"
echo "   Update app:    ./scripts/deploy.sh --build"
