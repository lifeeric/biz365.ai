# Campaign System Migration - Node.js CLI

## Quick Start

### Run All Migrations (Recommended)
```bash
cd backend
npm run migrate:campaign
```

### Run Individual Migrations
```bash
cd backend

# Run Part 1 only (Core Tables)
npm run migrate:campaign:1

# Run Part 2 only (Functions & Triggers)
npm run migrate:campaign:2

# Run Part 3 only (Foreign Keys)
npm run migrate:campaign:3

# Run Part 4 only (Initial Data)
npm run migrate:campaign:4
```

### Direct Node.js Execution
```bash
cd backend/migrations

# Run all migrations
node run-migration.js

# Run specific migration
node run-migration.js 1
node run-migration.js 2
node run-migration.js 3
node run-migration.js 4

# Show help
node run-migration.js --help
```

## Environment Setup

Make sure your `.env` file has the correct database configuration:

```env
DB_HOST=your-database-host
DB_PORT=5432
DB_NAME=your-database-name
DB_USER=your-database-user
DB_PASSWORD=your-database-password
DB_SSL=false
```

## What the Migration Does

1. **Part 1**: Creates 9 campaign system tables
2. **Part 2**: Adds functions, triggers, and performance indexes
3. **Part 3**: Sets up foreign key constraints and data validation
4. **Part 4**: Initializes default data and adds documentation

## Features

- ✅ **Safe Execution**: Drops existing tables safely with CASCADE
- ✅ **Error Handling**: Comprehensive error reporting and recovery
- ✅ **Progress Tracking**: Real-time progress and timing information
- ✅ **Verification**: Automatic verification after completion
- ✅ **Color Output**: Easy-to-read colored console output
- ✅ **Flexible**: Can run all or individual migrations

## Troubleshooting

### Common Issues:

1. **Database Connection Error**
   - Check your `.env` file database configuration
   - Ensure the database server is running
   - Verify credentials and network access

2. **Permission Errors**
   - Ensure the database user has CREATE, DROP, and INSERT permissions
   - Check if the database exists

3. **Migration Already Run**
   - The script will safely drop and recreate existing tables
   - No data will be lost from non-campaign tables

### Error Recovery:
If a migration fails:
1. Check the error message for specific details
2. Fix the issue (database connection, permissions, etc.)
3. Re-run the migration script
4. Individual parts can be re-run if needed

## Success Output

When successful, you'll see:
```
🎉 ALL MIGRATIONS COMPLETED SUCCESSFULLY!
Campaign system is now ready for use.

Tables created: 9
Functions created: 4
Customer segments: 10
User credit records: X
```

The campaign system is now ready for use in your application!
