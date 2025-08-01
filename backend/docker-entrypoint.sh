#!/bin/bash

# Database initialization script for Docker containers
set -e

echo "🗄️  Initializing database..."

# Run database migrations
echo "📊 Running database migrations..."
npx prisma migrate deploy

# Check if database needs seeding (if no access codes exist)
if [ "$SEED_DATABASE" = "true" ] || [ "$NODE_ENV" = "development" ]; then
    echo "🌱 Seeding database with initial data..."
    npx ts-node-dev --transpile-only src/scripts/seed.ts
    echo "✅ Database seeded successfully!"
else
    echo "ℹ️  Skipping database seeding (set SEED_DATABASE=true to enable)"
fi

echo "🚀 Starting application server..."

# Execute the main command (passed as arguments to this script)
exec "$@"
