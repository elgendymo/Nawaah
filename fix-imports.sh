#!/bin/bash

# Import Fixer Script
# Removes unused imports and fixes "Import can be shortened" warnings

echo "🚀 Starting Import Cleanup Process..."

# Check if we're in the project root
if [ ! -f "package.json" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

# Default directories to process
DIRS=${@:-"frontend backend"}

echo "📁 Processing directories: $DIRS"

# Run the Node.js version for JavaScript/TypeScript files
echo "🔧 Running JavaScript/TypeScript import fixer..."
node scripts/fix-imports.js $DIRS

# If TypeScript is available, also run the advanced TypeScript version
if command -v ts-node &> /dev/null; then
    echo "🔧 Running advanced TypeScript import fixer..."
    ts-node scripts/fix-imports-ts.ts $DIRS
else
    echo "ℹ️  ts-node not found, skipping advanced TypeScript analysis"
fi

# Run ESLint fix for both frontend and backend
for dir in $DIRS; do
    if [ -d "$dir" ]; then
        echo "🔍 Running ESLint fix for $dir..."
        cd "$dir"

        # Check if ESLint config exists
        if [ -f ".eslintrc.json" ] || [ -f ".eslintrc.js" ] || [ -f "eslint.config.js" ]; then
            npx eslint . --ext .ts,.tsx,.js,.jsx --fix --quiet || true
        else
            echo "⚠️  No ESLint config found in $dir, skipping ESLint fix"
        fi

        cd ..
    fi
done

# Run Prettier if available
for dir in $DIRS; do
    if [ -d "$dir" ]; then
        echo "💅 Running Prettier for $dir..."
        cd "$dir"

        if [ -f "package.json" ] && grep -q "prettier" package.json; then
            npx prettier --write "**/*.{ts,tsx,js,jsx}" || true
        else
            echo "ℹ️  Prettier not configured in $dir, skipping"
        fi

        cd ..
    fi
done

echo "✅ Import cleanup completed!"
echo "📊 Summary:"
echo "   - Removed unused imports"
echo "   - Shortened import paths where possible"
echo "   - Organized import statements"
echo "   - Applied ESLint fixes"
echo "   - Applied Prettier formatting"
