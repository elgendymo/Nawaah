#!/bin/bash

# Project Cleanup Script - Remove duplicates and organize files
set -e

echo "🧹 Starting project cleanup..."

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

print_status() {
    echo -e "${BLUE}[CLEANUP]${NC} $1"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Create data directory if it doesn't exist
mkdir -p data

print_status "Cleaning up duplicated database files..."

# Move database files to data directory and remove duplicates
if [ -f "identifier.sqlite" ]; then
    mv identifier.sqlite data/
    print_success "Moved root database file to data/"
fi

if [ -f "frontend/identifier.sqlite" ]; then
    rm frontend/identifier.sqlite
    print_success "Removed duplicate database file from frontend/"
fi

if [ -f "scripts/identifier.sqlite" ]; then
    rm scripts/identifier.sqlite
    print_success "Removed duplicate database file from scripts/"
fi

if [ -f "frontend/data/local.db" ]; then
    rm frontend/data/local.db
    print_success "Removed local.db from frontend/data/"
fi

print_status "Moving utility scripts to proper locations..."

# Move misplaced scripts to scripts directory
if [ -f "audit-secrets.js" ]; then
    mv audit-secrets.js scripts/
    print_success "Moved audit-secrets.js to scripts/"
fi

if [ -f "check-database.js" ]; then
    mv check-database.js scripts/
    print_success "Moved check-database.js to scripts/"
fi

if [ -f "diagnose-401.js" ]; then
    mv diagnose-401.js scripts/
    print_success "Moved diagnose-401.js to scripts/"
fi

if [ -f "test-sqlite-connection.js" ]; then
    mv test-sqlite-connection.js scripts/
    print_success "Moved test-sqlite-connection.js to scripts/"
fi

if [ -f "script.bash" ]; then
    mv script.bash scripts/legacy-script.bash
    print_success "Moved script.bash to scripts/legacy-script.bash"
fi

print_status "Removing old Netlify files..."

# Remove Netlify-related files since we migrated to Vercel
if [ -f "netlify.toml" ]; then
    rm netlify.toml
    print_success "Removed netlify.toml"
fi

if [ -d "frontend/.netlify" ]; then
    rm -rf frontend/.netlify
    print_success "Removed .netlify directory"
fi

print_status "Cleaning up build artifacts and temporary files..."

# Remove build artifacts and logs
rm -rf frontend/.next/cache 2>/dev/null || true
rm -rf backend/dist 2>/dev/null || true
rm -rf frontend/out 2>/dev/null || true
rm -rf backend/coverage 2>/dev/null || true
rm -rf frontend/coverage 2>/dev/null || true

# Remove log files
rm -rf backend/logs/*.log 2>/dev/null || true
find . -name "*.log" -not -path "./node_modules/*" -delete 2>/dev/null || true

# Remove OS-specific files
find . -name ".DS_Store" -delete 2>/dev/null || true
find . -name "Thumbs.db" -delete 2>/dev/null || true

print_success "Cleaned build artifacts and temporary files"

print_status "Organizing documentation..."

# Move documentation files into structured folders
mkdir -p docs/deployment docs/community docs/development docs/business

if [ -f "VERCEL_DEPLOYMENT.md" ] && [ ! -f "docs/deployment/VERCEL_DEPLOYMENT.md" ]; then
    mv VERCEL_DEPLOYMENT.md docs/deployment/
    print_success "Moved VERCEL_DEPLOYMENT.md to docs/deployment/"
fi

if [ -f "DOCKER_DEPLOYMENT.md" ] && [ ! -f "docs/deployment/DOCKER_DEPLOYMENT.md" ]; then
    mv DOCKER_DEPLOYMENT.md docs/deployment/
    print_success "Moved DOCKER_DEPLOYMENT.md to docs/deployment/"
fi

if [ -f "PRODUCTION_DEPLOYMENT.md" ] && [ ! -f "docs/deployment/PRODUCTION_DEPLOYMENT.md" ]; then
    mv PRODUCTION_DEPLOYMENT.md docs/deployment/
    print_success "Moved PRODUCTION_DEPLOYMENT.md to docs/deployment/"
fi

if [ -f "QUICK_START.md" ] && [ ! -f "docs/development/QUICK_START.md" ]; then
    mv QUICK_START.md docs/development/
    print_success "Moved QUICK_START.md to docs/development/"
fi

if [ -f "CODE_OF_CONDUCT.md" ] && [ ! -f "docs/community/CODE_OF_CONDUCT.md" ]; then
    mv CODE_OF_CONDUCT.md docs/community/
    print_success "Moved CODE_OF_CONDUCT.md to docs/community/"
fi

if [ -f "CONTRIBUTING.md" ] && [ ! -f "docs/community/CONTRIBUTING.md" ]; then
    mv CONTRIBUTING.md docs/community/
    print_success "Moved CONTRIBUTING.md to docs/community/"
fi

if [ -f "CHANGELOG.md" ] && [ ! -f "docs/business/CHANGELOG.md" ]; then
    mv CHANGELOG.md docs/business/
    print_success "Moved CHANGELOG.md to docs/business/"
fi

print_status "Removing duplicate environment templates..."

# Keep only the main environment templates
if [ -f ".env.production.template" ] && [ -f ".env.prod.template" ]; then
    rm .env.prod.template
    print_success "Removed duplicate .env.prod.template"
fi

if [ -f "frontend/.env.production.template" ] && [ -f ".env.production.template" ]; then
    rm frontend/.env.production.template
    print_success "Removed duplicate frontend/.env.production.template"
fi

print_status "Setting proper file permissions..."

# Set executable permissions for scripts
chmod +x scripts/*.sh 2>/dev/null || true
chmod +x scripts/*.bash 2>/dev/null || true

# Secure database files
chmod 644 data/*.sqlite 2>/dev/null || true
chmod 755 data/ 2>/dev/null || true

print_success "Set proper file permissions"

print_status "Verifying cleanup..."

# Count files before and after
TOTAL_FILES=$(find . -type f -not -path "./node_modules/*" -not -path "./.git/*" | wc -l)

echo ""
echo "=================================================="
echo -e "${GREEN}🎉 Project cleanup completed successfully!${NC}"
echo ""
echo "📊 Cleanup Summary:"
echo "   ✅ Duplicated database files removed"
echo "   ✅ Utility scripts organized"
echo "   ✅ Netlify files removed"
echo "   ✅ Build artifacts cleaned"
echo "   ✅ Documentation organized"
echo "   ✅ File permissions set"
echo ""
echo "📁 Organized structure:"
echo "   ├── 📚 docs/              # Documentation"
echo "   ├── 🗄️ data/              # Database files"
echo "   ├── 🛠️ scripts/           # All utility scripts"
echo "   ├── 🎨 frontend/          # Clean frontend"
echo "   └── ⚡ backend/           # Clean backend"
echo ""
echo "🚀 Ready for pre-deployment check!"
echo ""
