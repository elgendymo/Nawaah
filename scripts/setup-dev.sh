#!/bin/bash
# Development setup script for Nawaah platform
# This script sets up the entire development environment

set -e

echo "🚀 Setting up Nawaah development environment..."

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ required. Current version: $(node --version)"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Setup backend
echo "🔧 Setting up backend..."
cd backend
npm install
echo "📊 Setting up database..."
npx prisma generate
npx prisma migrate dev --name init
npm run seed
cd ..

# Setup frontend
echo "🎨 Setting up frontend..."
cd frontend
npm install
cd ..

# Create environment files if they don't exist
if [ ! -f backend/.env ]; then
    echo "📄 Creating environment files..."
    cp config/environments/.env.local backend/.env
fi

echo "🎉 Setup complete!"
echo ""
echo "📋 Next steps:"
echo "  1. Start development: npm run dev"
echo "  2. Visit frontend: http://localhost:3000"
echo "  3. Test API: http://localhost:3001/health"
echo ""
echo "🧪 Test with access codes: AMP2024, LIS2024, DEMO001, DEMO002, TEST123"
