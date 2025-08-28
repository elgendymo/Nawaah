#!/usr/bin/env node
const Database = require('better-sqlite3');
const path = require('path');

// Initialize SQLite database for local development
const dbPath = path.join(__dirname, '../frontend/identifier.sqlite');
console.log('Initializing SQLite database at:', dbPath);

const db = new Database(dbPath);

try {
  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS community_pools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS access_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      is_used BOOLEAN DEFAULT FALSE,
      used_at DATETIME,
      community_pool_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      community_pool_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Insert default community pool
  const insertPool = db.prepare(`
    INSERT OR REPLACE INTO community_pools (id, name, location, description) 
    VALUES (1, ?, ?, ?)
  `);
  insertPool.run('Local Development Pool', 'Localhost', 'Development community for testing');

  // Clear existing access codes and insert fresh ones
  db.prepare('DELETE FROM access_codes').run();

  const insertCode = db.prepare(`
    INSERT INTO access_codes (code, community_pool_id, is_used) 
    VALUES (?, 1, 0)
  `);

  // Insert test access codes
  const testCodes = ['dev123', 'test456', 'local789', 'welcome001', 'welcome002', 'demo999'];
  testCodes.forEach(code => {
    const normalized = code.trim().toLowerCase();
    insertCode.run(normalized);
    console.log(`✅ Added access code: ${normalized}`);
  });

  // Verify the data
  const codeCount = db.prepare('SELECT COUNT(*) as count FROM access_codes WHERE is_used = 0').get();
  const poolCount = db.prepare('SELECT COUNT(*) as count FROM community_pools').get();

  console.log(`\n🎉 Database initialized successfully!`);
  console.log(`📊 Community pools: ${poolCount.count}`);
  console.log(`🔑 Available access codes: ${codeCount.count}`);
  console.log(`\nTest codes you can use:`);
  testCodes.forEach(code => console.log(`  - ${code}`));

} catch (error) {
  console.error('❌ Error initializing database:', error);
  process.exit(1);
} finally {
  db.close();
}
