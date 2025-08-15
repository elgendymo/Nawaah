#!/bin/bash

# Netlify Build Secrets Scanning Fix Script
# This script helps identify and resolve secrets scanning issues

echo "🔍 Checking for potential secrets in your repository..."

# 1. Find and list potential secret files that should be excluded
echo "📁 Checking for common secret files..."
find . -name "*.env*" -not -path "./node_modules/*" -not -path "./.git/*"
find . -name "*.key" -not -path "./node_modules/*" -not -path "./.git/*"
find . -name "*.pem" -not -path "./node_modules/*" -not -path "./.git/*"
find . -name "*secret*" -not -path "./node_modules/*" -not -path "./.git/*"
find . -name "*token*" -not -path "./node_modules/*" -not -path "./.git/*"

echo ""
echo "🔧 Creating/updating .gitignore to exclude secret files..."

# 2. Create or update .gitignore
cat >> .gitignore << 'EOF'

# Environment variables and secrets
.env
.env.local
.env.development.local
.env.test.local
.env.production.local
.env.*

# API Keys and secrets
*.key
*.pem
*secret*
*token*
secrets/
.secrets/

# Build outputs that might contain secrets
.netlify/
dist/
build/

# IDE and editor files
.vscode/settings.json
.idea/
*.swp
*.swo

EOF

echo "✅ Updated .gitignore"

# 3. Create netlify.toml configuration
echo "📝 Creating netlify.toml configuration..."

cat > netlify.toml << 'EOF'
[build]
  # Build command
  command = "npm run build"
  # Build output directory
  publish = "dist"

[build.environment]
  # Node version
  NODE_VERSION = "18"
  # Disable secrets scanning for specific paths if needed
  # SECRETS_SCAN_OMIT_PATHS = ".netlify/,dist/,build/"
  # SECRETS_SCAN_ENABLED = "false"

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"

# Redirects
# [[redirects]]
#   from = "/api/*"
#   to = "/.netlify/functions/:splat"
#   status = 200

# Environment variables (use Netlify dashboard instead)
# [context.production.environment]
#   NODE_ENV = "production"

EOF

echo "✅ Created netlify.toml"

# 4. Create environment variable template
echo "📋 Creating environment variable template..."

cat > .env.example << 'EOF'
# API Configuration
API_URL=https://api.example.com
API_VERSION=v1

# Database Configuration
DATABASE_URL=your_database_url_here
DATABASE_NAME=your_database_name

# Authentication
JWT_SECRET=your_jwt_secret_here
AUTH_DOMAIN=your_auth_domain

# Third-party services
STRIPE_PUBLISHABLE_KEY=pk_test_your_key_here
GOOGLE_ANALYTICS_ID=GA-XXXXXXXXX
SENTRY_DSN=your_sentry_dsn

# Build configuration
NODE_ENV=production
BUILD_ENV=production
EOF

echo "✅ Created .env.example template"

# 5. Create a secrets audit script
cat > audit-secrets.js << 'EOF'
#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Patterns that might indicate secrets
const secretPatterns = [
  /api[_-]?key/i,
  /secret[_-]?key/i,
  /access[_-]?token/i,
  /auth[_-]?token/i,
  /password/i,
  /private[_-]?key/i,
  /jwt[_-]?secret/i,
  /database[_-]?url/i,
  /connection[_-]?string/i
];

// File extensions to check
const extensions = ['.js', '.ts', '.jsx', '.tsx', '.json', '.yml', '.yaml'];

function scanFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      secretPatterns.forEach(pattern => {
        if (pattern.test(line) && !line.trim().startsWith('//') && !line.trim().startsWith('*')) {
          console.log(`⚠️  Potential secret in ${filePath}:${index + 1}`);
          console.log(`   ${line.trim()}`);
        }
      });
    });
  } catch (error) {
    // Skip files that can't be read
  }
}

function scanDirectory(dir) {
  const items = fs.readdirSync(dir);

  items.forEach(item => {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      // Skip node_modules and .git
      if (item !== 'node_modules' && item !== '.git' && item !== 'dist' && item !== 'build') {
        scanDirectory(fullPath);
      }
    } else if (extensions.includes(path.extname(item))) {
      scanFile(fullPath);
    }
  });
}

console.log('🔍 Scanning for potential secrets...\n');
scanDirectory('.');
console.log('\n✅ Scan complete');
EOF

chmod +x audit-secrets.js
echo "✅ Created secrets audit script"

# 6. Create a clean build script
cat > clean-build.js << 'EOF'
#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Files and directories to clean
const cleanTargets = [
  '.env',
  '.env.local',
  '.env.production.local',
  '.env.development.local',
  'dist/.env',
  'build/.env',
  '.netlify'
];

function cleanSecrets() {
  console.log('🧹 Cleaning potential secret files...');

  cleanTargets.forEach(target => {
    try {
      if (fs.existsSync(target)) {
        if (fs.statSync(target).isDirectory()) {
          fs.rmSync(target, { recursive: true, force: true });
        } else {
          fs.unlinkSync(target);
        }
        console.log(`✅ Removed: ${target}`);
      }
    } catch (error) {
      console.log(`❌ Could not remove ${target}:`, error.message);
    }
  });
}

cleanSecrets();
EOF

chmod +x clean-build.js
echo "✅ Created clean build script"

echo ""
echo "🎯 Next steps to fix your Netlify build:"
echo "1. Run: node audit-secrets.js (to scan for secrets)"
echo "2. Run: node clean-build.js (to clean secret files)"
echo "3. Remove any hardcoded secrets from your code"
echo "4. Set environment variables in Netlify dashboard instead"
echo "5. Commit and push changes"
echo ""
echo "🔧 If secrets scanning is too strict, add to netlify.toml:"
echo "   SECRETS_SCAN_ENABLED = \"false\""
echo "   or use SECRETS_SCAN_OMIT_PATHS for specific directories"
echo ""
echo "📚 Netlify Secrets Scanning Docs:"
echo "   https://docs.netlify.com/security/secrets-scanning/"

# This file has been moved to scripts/legacy-script.bash
# Please use the organized scripts from the scripts directory
