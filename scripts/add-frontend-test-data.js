#!/usr/bin/env node

/**
 * Add test access codes to frontend SQLite database
 */

const Database = require('better-sqlite3');
const { join } = require('path');
const { existsSync, mkdirSync } = require('fs');

// Initialize the database (same as frontend)
const dbPath = './frontend/data/identifier.sqlite';
const fullPath = join(process.cwd(), dbPath);

// Ensure the data directory exists
const dir = join(process.cwd(), 'frontend/data');
if (!existsSync(dir)) {
  mkdirSync(dir, { recursive: true });
}

const db = new Database(fullPath);

// Initialize basic tables (same as frontend development client)
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    community_pool_id INTEGER,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS access_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    used_at DATETIME,
    community_pool_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS community_pools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    location TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

async function main() {
  try {
    console.log('🚀 Adding test data to frontend database...');

    // Create community pool
    const insertPool = db.prepare(`
      INSERT OR IGNORE INTO community_pools (name, description, location)
      VALUES (?, ?, ?)
    `);
    
    const poolResult = insertPool.run(
      'Test Community Pool',
      'Generated test data for matching logic testing',
      'Global Test Environment'
    );

    let poolId = poolResult.lastInsertRowid;
    if (poolResult.changes === 0) {
      // Get existing pool ID
      const getPool = db.prepare('SELECT id FROM community_pools LIMIT 1');
      const existingPool = getPool.get();
      poolId = existingPool?.id || 1;
    }

    console.log('✅ Created/found community pool with ID:', poolId);

    // Create access codes
    const insertCode = db.prepare(`
      INSERT OR REPLACE INTO access_codes (code, community_pool_id, is_used)
      VALUES (?, ?, FALSE)
    `);

    const codes = ['test001', 'test002', 'test003', 'demo123', 'match001'];
    for (const code of codes) {
      const normalized = code.trim().toLowerCase();
      insertCode.run(normalized, poolId);
      console.log(`✅ Created/updated access code: ${normalized}`);
    }

    // Verify data
    const countCodes = db.prepare('SELECT COUNT(*) as count FROM access_codes').get();
    const countPools = db.prepare('SELECT COUNT(*) as count FROM community_pools').get();

    console.log('\n🎉 Test data creation completed!');
    console.log(`📊 Summary:`);
    console.log(`   Access codes: ${countCodes.count}`);
    console.log(`   Community pools: ${countPools.count}`);
    console.log(`   Database: ${fullPath}`);

    console.log('\n🧪 Your frontend test data is ready!');

  } catch (error) {
    console.error('❌ Fatal error:', error.message);
    console.error(error.stack);
  } finally {
    db.close();
  }
}

main();