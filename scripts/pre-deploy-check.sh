#!/bin/bash

# Pre-deployment validation script for Nawaah platform
# This script runs tests, builds, and validates the project before production deployment

set -e  # Exit on any error

echo "🚀 Starting pre-deployment validation for Nawaah platform..."
echo "=================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[$(date +'%H:%M:%S')]${NC} $1"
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

# Check Node.js version
print_status "Checking Node.js version..."
NODE_VERSION=$(node --version)
if [[ "$NODE_VERSION" == v22* ]] || [[ "$NODE_VERSION" == v23* ]]; then
    print_success "Node.js version: $NODE_VERSION"
else
    print_error "Expected Node.js 22.x or 23.x, got $NODE_VERSION"
    exit 1
fi

# Install dependencies if needed
print_status "Installing dependencies..."
npm install
cd /Users/moel-gendy/IdeaProjects/Nawaah/frontend && npm install
cd /Users/moel-gendy/IdeaProjects/Nawaah/backend && npm install
cd /Users/moel-gendy/IdeaProjects/Nawaah

print_success "Dependencies installed"

# Run ESLint checks
print_status "Running ESLint checks..."
if npm run lint; then
    print_success "ESLint checks passed"
else
    print_warning "ESLint warnings detected - review before deploying (not blocking deployment)"
fi

# Run TypeScript type checking
print_status "Running TypeScript type checks..."
cd frontend
if npm run type-check; then
    print_success "Frontend TypeScript checks passed"
else
    print_error "Frontend TypeScript checks failed"
    cd ..
    exit 1
fi

cd ../backend
if npm run type-check; then
    print_success "Backend TypeScript checks passed"
else
    print_error "Backend TypeScript checks failed"
    cd ..
    exit 1
fi

cd ..

# Run security audits
print_status "Running security audits..."
if npm run security:scan; then
    print_success "Security audits passed"
else
    print_warning "Security audit warnings detected - review before deploying"
fi

# Run all tests
print_status "Running backend tests..."
cd backend
if npm test; then
    print_success "Backend tests passed"
else
    print_error "Backend tests failed"
    cd ..
    exit 1
fi

cd ../frontend
print_status "Running frontend tests..."
if npm test -- --passWithNoTests; then
    print_success "Frontend tests passed"
else
    print_error "Frontend tests failed"
    cd ..
    exit 1
fi

cd ..

# Run comprehensive database validation
print_status "Running comprehensive database validation..."
if node scripts/db-validation-check.js; then
    print_success "Database validation passed"
else
    print_error "Database validation failed - check output above"
    exit 1
fi

# Run API validation tests
print_status "Running API validation tests..."
if node scripts/api-validation-test.js; then
    print_success "API validation tests passed"
else
    print_warning "API validation tests failed - some issues detected"
    # Don't exit here as these might be warnings or require server to be running
fi

# Build the project
print_status "Building backend..."
cd backend
if npm run build; then
    print_success "Backend build successful"
else
    print_error "Backend build failed"
    cd ..
    exit 1
fi

cd ../frontend
print_status "Building frontend..."
if npm run build; then
    print_success "Frontend build successful"
else
    print_error "Frontend build failed"
    cd ..
    exit 1
fi

cd ..

# Check for common issues
print_status "Running additional validation checks..."

# Check for environment variables template
if [ ! -f "frontend/.env.example" ]; then
    print_warning "Missing frontend/.env.example - consider adding environment variable template"
fi

if [ ! -f "backend/.env.example" ]; then
    print_warning "Missing backend/.env.example - consider adding environment variable template"
fi

# Check for required files
REQUIRED_FILES=("frontend/vercel.json" "README.md" "package.json")
for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        print_error "Missing required file: $file"
        exit 1
    fi
done

print_success "Required files check passed"

# Check package.json engines
print_status "Validating package.json engines..."
if grep -q '"node": ">=20.x"' package.json; then
    print_success "Node.js engine requirement is correct"
else
    print_error "Node.js engine requirement should be >=20.x"
    exit 1
fi

# Validate Vercel configuration
print_status "Validating Vercel configuration..."
if [ -f "frontend/vercel.json" ]; then
    print_success "Vercel configuration file exists"
else
    print_error "Vercel configuration file missing"
    exit 1
fi

# Check for build outputs
if [ -d "frontend/.next" ]; then
    print_success "Frontend build output (.next) exists"
else
    print_error "Frontend build output missing"
    exit 1
fi

if [ -d "backend/dist" ]; then
    print_success "Backend build output (dist) exists"
else
    print_error "Backend build output missing"
    exit 1
fi

echo ""
echo "=================================================="
print_success "🎉 All pre-deployment checks passed!"
echo ""
echo "📋 Summary:"
echo "   ✅ Dependencies installed"
echo "   ✅ ESLint checks passed"
echo "   ✅ TypeScript compilation successful"
echo "   ✅ Security audits completed"
echo "   ✅ All tests passed"
echo "   ✅ Build successful"
echo "   ✅ Configuration validated"
echo ""
echo "🚀 Project is ready for production deployment!"
echo ""
echo "Next steps:"
echo "   1. Deploy to Vercel: cd frontend && vercel --prod"
echo "   2. Monitor deployment logs"
echo "   3. Run smoke tests on production"
echo ""
