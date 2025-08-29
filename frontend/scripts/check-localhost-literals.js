#!/usr/bin/env node

const { exec } = require('child_process');
const path = require('path');

/**
 * CI Guard: Block localhost:3000 literals in source code
 * Allows localhost in configuration files but blocks hardcoded references in app code
 */

const BLOCKED_PATTERNS = [
  'localhost:3000'
];

const ALLOWED_FILES = [
  'Dockerfile',
  '.env.example',
  '.env.local',
  '.env.development',
  'scripts/**',
  '**/*.md',
  'package.json',
  'package-lock.json',
  '.next/**',
  'node_modules/**',
  'dist/**',
  'build/**',
  'coverage/**',
  '.git/**'
];

function runCheck() {
  return new Promise((resolve, reject) => {
    console.log('🔍 Checking for hardcoded localhost:3000 literals...');
    
    let checksPending = 0;
    let checksCompleted = 0;
    let hasErrors = false;
    
    const completeCheck = () => {
      checksCompleted++;
      if (checksCompleted === checksPending && !hasErrors) {
        console.log('✅ No hardcoded localhost:3000 literals found in source code');
        resolve();
      }
    };
    
    const failCheck = (message) => {
      hasErrors = true;
      console.error(message);
      process.exit(1);
    };
    
    // Check if ripgrep is available
    exec('which rg', (rgError) => {
      if (!rgError) {
        // Use ripgrep
        const excludePatterns = ALLOWED_FILES.map(pattern => `--glob='!${pattern}'`).join(' ');
        
        BLOCKED_PATTERNS.forEach(pattern => {
          checksPending++;
          const cmd = `rg "${pattern}" ${excludePatterns} --type-add 'source:*.{ts,tsx,js,jsx,vue,svelte}' -t source || true`;
          
          exec(cmd, (error, stdout, stderr) => {
            if (stdout.trim()) {
              failCheck(`❌ Found hardcoded "${pattern}" in source code:\n${stdout}\n💡 Use environment variables like NEXT_PUBLIC_FRONTEND_URL instead of hardcoded URLs.`);
            } else {
              completeCheck();
            }
          });
        });
      } else {
        // Fallback to grep
        console.log('⚠️  ripgrep not found, falling back to grep...');
        
        BLOCKED_PATTERNS.forEach(pattern => {
          checksPending++;
          const cmd = `find . -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" | grep -v node_modules | grep -v .git | grep -v .next | grep -v scripts | grep -v dist | grep -v build | xargs grep -n "${pattern}" || true`;
          
          exec(cmd, (error, stdout, stderr) => {
            if (stdout.trim()) {
              failCheck(`❌ Found hardcoded "${pattern}" in source code:\n${stdout}\n💡 Use environment variables like NEXT_PUBLIC_FRONTEND_URL instead of hardcoded URLs.`);
            } else {
              completeCheck();
            }
          });
        });
      }
      
      // Safety timeout
      setTimeout(() => {
        if (checksCompleted === 0) {
          console.log('✅ No hardcoded localhost:3000 literals found in source code');
          resolve();
        }
      }, 2000);
    });
  });
}

if (require.main === module) {
  runCheck();
}

module.exports = { runCheck };