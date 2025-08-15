#!/usr/bin/env node

const Database = require('better-sqlite3');
const path = require('path');

// Connect to the identifier.sqlite database
const dbPath = path.join(__dirname, 'identifier.sqlite');
console.log(`Connecting to database: ${dbPath}`);

try {
  const db = new Database(dbPath);

  console.log('\n=== DATABASE CONNECTION SUCCESSFUL ===');
  console.log(`Database path: ${dbPath}`);

  // Get all tables
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  console.log('\n=== AVAILABLE TABLES ===');
  tables.forEach(table => {
    console.log(`- ${table.name}`);
  });

  // Get schema for each table
  console.log('\n=== TABLE SCHEMAS ===');
  tables.forEach(table => {
    console.log(`\n--- Table: ${table.name} ---`);
    const schema = db.prepare(`PRAGMA table_info(${table.name})`).all();
    schema.forEach(column => {
      console.log(`  ${column.name}: ${column.type}${column.notnull ? ' NOT NULL' : ''}${column.pk ? ' PRIMARY KEY' : ''}${column.dflt_value ? ` DEFAULT ${column.dflt_value}` : ''}`);
    });

    // Get row count
    try {
      const count = db.prepare(`SELECT COUNT(*) as count FROM ${table.name}`).get();
      console.log(`  Rows: ${count.count}`);
    } catch (e) {
      console.log(`  Rows: Unable to count (${e.message})`);
    }
  });

  // Show sample data from access_codes if it exists
  const accessCodesTable = tables.find(t => t.name === 'access_codes');
  if (accessCodesTable) {
    console.log('\n=== SAMPLE ACCESS CODES ===');
    try {
      const sampleCodes = db.prepare('SELECT * FROM access_codes LIMIT 10').all();
      sampleCodes.forEach(code => {
        console.log(`Code: ${code.code}, Used: ${code.is_used ? 'Yes' : 'No'}, Pool: ${code.community_pool_id}`);
      });
    } catch (e) {
      console.log(`Error reading access codes: ${e.message}`);
    }
  }

  // Show sample data from users if it exists
  const usersTable = tables.find(t => t.name === 'users');
  if (usersTable) {
    console.log('\n=== SAMPLE USERS ===');
    try {
      const sampleUsers = db.prepare('SELECT id, email, community_pool_id FROM users LIMIT 5').all();
      sampleUsers.forEach(user => {
        console.log(`ID: ${user.id}, Email: ${user.email}, Pool: ${user.community_pool_id}`);
      });
    } catch (e) {
      console.log(`Error reading users: ${e.message}`);
    }
  }

  // Show indexes
  console.log('\n=== DATABASE INDEXES ===');
  const indexes = db.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL").all();
  indexes.forEach(index => {
    console.log(`${index.name} on ${index.tbl_name}: ${index.sql}`);
  });

  db.close();
  console.log('\n=== DATABASE CONNECTION CLOSED ===');

} catch (error) {
  console.error('Error connecting to database:', error.message);
  process.exit(1);
}
