#!/bin/bash

echo "🚀 Starting Supabase Database Migration Process..."

# Step 1: Generate Prisma client
echo "📦 Generating Prisma client..."
npx prisma generate

# Step 2: Reset database (this will drop all tables and recreate them)
echo "🗄️ Resetting database schema..."
npx prisma db push --force-reset

# Step 3: Run migrations to create tables
echo "📋 Creating database tables..."
npx prisma db push

# Step 4: Seed database with test data
echo "🌱 Seeding database with test data..."
npx tsx src/scripts/seed-test-data.ts

echo "✅ Migration completed successfully!"
echo "🎉 Your Supabase database is now ready with 100 test users and access codes!"
