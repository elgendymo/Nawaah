// Quick SQLite Connection Test for identifier.sqlite
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve('/Users/moel-gendy/IdeaProjects/Nawaah/identifier.sqlite');

console.log('🔍 SQLite Database Connection Details for identifier.sqlite');
console.log('=' .repeat(60));
console.log(`📁 Database Path: ${dbPath}`);
console.log(`📦 Connection String: file:${dbPath}`);

try {
  const db = new Database(dbPath, { readonly: false });

  // Test connection
  const testQuery = db.prepare('SELECT sqlite_version() as version').get();
  console.log(`✅ Connection successful! SQLite version: ${testQuery.version}`);

  // Get database info
  const fileStats = require('fs').statSync(dbPath);
  console.log(`📊 Database size: ${(fileStats.size / 1024).toFixed(2)} KB`);
  console.log(`📅 Last modified: ${fileStats.mtime.toISOString()}`);

  db.close();

  console.log('\n🎯 Quick Start for IntelliJ/DataGrip:');
  console.log('1. Open DataSource settings (Cmd+;)');
  console.log('2. Add new SQLite datasource');
  console.log(`3. Set file path: ${dbPath}`);
  console.log('4. Test connection');

  console.log('\n🔧 Environment Variables for .env.local:');
  console.log('USE_SQLITE=true');
  console.log(`DATABASE_PATH=${dbPath}`);
  console.log('NODE_ENV=development');

} catch (error) {
  console.error('❌ Connection failed:', error.message);
}
