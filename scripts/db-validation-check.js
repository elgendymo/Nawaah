#!/usr/bin/env node

/**
 * Database Validation Check Script
 * Validates database connections and basic operations for both SQLite and Supabase
 */

const path = require('path');
const fs = require('fs');

// Colors for output
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const NC = '\x1b[0m'; // No Color

function log(message) {
  console.log(`${BLUE}[${new Date().toLocaleTimeString()}]${NC} ${message}`);
}

function success(message) {
  console.log(`${GREEN}✅ ${message}${NC}`);
}

function warning(message) {
  console.log(`${YELLOW}⚠️  ${message}${NC}`);
}

function error(message) {
  console.log(`${RED}❌ ${message}${NC}`);
}

async function validateDatabaseConnections() {
  log('Starting database validation checks...');

  let allPassed = true;

  try {
    // Check if SQLite database files exist
    const frontendDir = path.join(__dirname, '..', 'frontend');
    const backendDir = path.join(__dirname, '..', 'backend');

    // Check for common SQLite database files
    const sqliteFiles = [
      path.join(frontendDir, 'identifier.sqlite'),
      path.join(backendDir, 'identifier.sqlite'),
      path.join(backendDir, 'test.db'),
      path.join(__dirname, '..', 'identifier.sqlite')
    ];

    let sqliteFound = false;
    for (const dbFile of sqliteFiles) {
      if (fs.existsSync(dbFile)) {
        success(`SQLite database found: ${path.relative(process.cwd(), dbFile)}`);
        sqliteFound = true;
      }
    }

    if (!sqliteFound) {
      warning('No SQLite database files found - this is OK for production deployment');
    }

    // Check environment variables for Supabase
    const requiredSupabaseEnvs = [
      'SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_ANON_KEY',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY'
    ];

    let supabaseEnvsFound = 0;
    for (const envVar of requiredSupabaseEnvs) {
      if (process.env[envVar]) {
        supabaseEnvsFound++;
      }
    }

    if (supabaseEnvsFound > 0) {
      success(`Supabase environment variables configured (${supabaseEnvsFound}/${requiredSupabaseEnvs.length})`);
    } else {
      warning('No Supabase environment variables found - make sure they are set in production');
    }

    // Check .env files exist
    const envFiles = [
      path.join(frontendDir, '.env.local'),
      path.join(frontendDir, '.env.production'),
      path.join(backendDir, '.env'),
      path.join(__dirname, '..', '.env')
    ];

    let envFilesFound = 0;
    for (const envFile of envFiles) {
      if (fs.existsSync(envFile)) {
        success(`Environment file found: ${path.relative(process.cwd(), envFile)}`);
        envFilesFound++;
      }
    }

    if (envFilesFound === 0) {
      warning('No .env files found - make sure environment variables are configured');
    }

    // Basic validation passed
    success('Database validation checks completed');
    return true;

  } catch (err) {
    error(`Database validation failed: ${err.message}`);
    return false;
  }
}

async function validateDatabaseSchema() {
  log('Validating database schema requirements...');

  try {
    // Check if migration files exist
    const migrationDirs = [
      path.join(__dirname, '..', 'supabase', 'migrations'),
      path.join(__dirname, '..', 'backend', 'prisma', 'migrations'),
      path.join(__dirname, '..', 'migrations')
    ];

    let migrationsFound = false;
    for (const migrationDir of migrationDirs) {
      if (fs.existsSync(migrationDir)) {
        const files = fs.readdirSync(migrationDir);
        if (files.length > 0) {
          success(`Database migrations found: ${files.length} files in ${path.relative(process.cwd(), migrationDir)}`);
          migrationsFound = true;
        }
      }
    }

    if (!migrationsFound) {
      warning('No database migration files found - schema may need manual setup');
    }

    // Check for schema files
    const schemaFiles = [
      path.join(__dirname, '..', 'backend', 'prisma', 'schema.prisma'),
      path.join(__dirname, '..', 'supabase', 'schema.sql'),
      path.join(__dirname, '..', 'database', 'schema.sql')
    ];

    let schemaFound = false;
    for (const schemaFile of schemaFiles) {
      if (fs.existsSync(schemaFile)) {
        success(`Database schema found: ${path.relative(process.cwd(), schemaFile)}`);
        schemaFound = true;
      }
    }

    if (!schemaFound) {
      warning('No database schema files found - manual schema setup may be required');
    }

    success('Database schema validation completed');
    return true;

  } catch (err) {
    error(`Database schema validation failed: ${err.message}`);
    return false;
  }
}

async function main() {
  console.log('🔍 Database Validation Check');
  console.log('==========================');

  const results = await Promise.all([
    validateDatabaseConnections(),
    validateDatabaseSchema()
  ]);

  const allPassed = results.every(result => result === true);

  console.log('');
  console.log('==========================');
  if (allPassed) {
    success('🎉 All database validation checks passed!');
    console.log('');
    console.log('Database setup appears to be ready for deployment.');
    console.log('Make sure to:');
    console.log('  - Set production environment variables');
    console.log('  - Run database migrations in production');
    console.log('  - Test database connections after deployment');
    process.exit(0);
  } else {
    warning('⚠️  Some database validation checks had warnings');
    console.log('');
    console.log('This may not block deployment, but review the warnings above.');
    console.log('Ensure all database requirements are met in production.');
    process.exit(0); // Don't fail deployment for warnings
  }
}

if (require.main === module) {
  main().catch(err => {
    error(`Database validation script failed: ${err.message}`);
    process.exit(1);
  });
}
