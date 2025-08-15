# SQLite Database Connection Guide for identifier.sqlite

## Database Location
- **File**: `/Users/moel-gendy/IdeaProjects/Nawaah/identifier.sqlite`
- **Type**: SQLite 3 Database
- **Purpose**: Local development database for Nawaah platform

## Connection Details

### For Node.js/JavaScript Applications
```javascript
const Database = require('better-sqlite3');
const db = new Database('/Users/moel-gendy/IdeaProjects/Nawaah/identifier.sqlite');

// Example usage
const users = db.prepare('SELECT * FROM users').all();
console.log(users);

db.close();
```

### For Command Line Access
```bash
# Using sqlite3 CLI (if installed)
sqlite3 /Users/moel-gendy/IdeaProjects/Nawaah/identifier.sqlite

# Common sqlite3 commands:
.tables          # List all tables
.schema          # Show all table schemas
.schema users    # Show specific table schema
SELECT * FROM access_codes LIMIT 10;  # Query data
```

### For GUI Tools
**Database Path**: `/Users/moel-gendy/IdeaProjects/Nawaah/identifier.sqlite`

Popular SQLite GUI tools:
- **DB Browser for SQLite** (Free): https://sqlitebrowser.org/
- **TablePlus** (Mac): https://tableplus.com/
- **DBeaver** (Free): https://dbeaver.io/
- **Sequel Pro** (Mac, Free): https://www.sequelpro.com/

## Environment Configuration

### For Local Development (.env.local)
```bash
# Use SQLite instead of Supabase for local development
USE_SQLITE=true
DATABASE_PATH=./identifier.sqlite

# Or set the full path
DATABASE_URL=file:./identifier.sqlite

# Disable Supabase for local development
DISABLE_SUPABASE=true
```

### In your database.ts configuration
The database is already configured to use SQLite for local development when:
- `USE_SQLITE=true` is set
- `NODE_ENV=development` is set
- Supabase credentials are not available

## Quick Database Inspection

Run the examination script I created:
```bash
cd /Users/moel-gendy/IdeaProjects/Nawaah
node scripts/examine-sqlite-db.js
```

This will show you:
- All available tables
- Table schemas with column details
- Row counts for each table
- Sample data from key tables
- Database indexes

## Expected Schema Structure

Based on your Nawaah platform, the database likely contains these tables:

### `users`
- `id` (INTEGER, PRIMARY KEY)
- `email` (TEXT, UNIQUE, NOT NULL)
- `community_pool_id` (INTEGER)
- `created_at` (DATETIME)
- `updated_at` (DATETIME)

### `access_codes`
- `id` (INTEGER, PRIMARY KEY)
- `code` (TEXT, UNIQUE, NOT NULL)
- `is_used` (BOOLEAN, DEFAULT FALSE)
- `used_at` (DATETIME)
- `community_pool_id` (INTEGER)
- `created_at` (DATETIME)

### `community_pools`
- `id` (INTEGER, PRIMARY KEY)
- `name` (TEXT, NOT NULL)
- `location` (TEXT)
- `description` (TEXT)
- `created_at` (DATETIME)

### `profiles`
- `id` (INTEGER, PRIMARY KEY)
- `user_id` (INTEGER, UNIQUE, NOT NULL)
- `first_name` (TEXT)
- `last_name` (TEXT)
- `age` (INTEGER)
- `gender` (TEXT)
- `created_at` (DATETIME)
- `updated_at` (DATETIME)

## Usage in Your Application

The database is already integrated into your application through:
- `/frontend/lib/server/database.ts` - Database abstraction layer
- Automatic fallback from Supabase to SQLite in development
- Pre-seeded with test data for development

## Test Access Codes

Your database should contain these test access codes:
- `DEV123`
- `TEST456`
- `LOCAL789`
- `WELCOME001`
- `WELCOME002`

## Troubleshooting

1. **Permission Issues**: Ensure the database file is readable/writable
2. **Path Issues**: Use absolute paths or relative paths from your project root
3. **Missing better-sqlite3**: Install with `npm install better-sqlite3`
4. **File Corruption**: Check file size and try opening with sqlite3 CLI

## Backup and Migration

```bash
# Create backup
cp identifier.sqlite identifier.sqlite.backup

# Export to SQL
sqlite3 identifier.sqlite .dump > database_backup.sql

# Import from SQL
sqlite3 new_database.sqlite < database_backup.sql
```
