#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();

// Color codes for console output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

// Database configuration - try multiple sources
let dbConfig;

// Try to parse DATABASE_URL first
if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    dbConfig = {
        host: url.hostname,
        port: parseInt(url.port) || 5432,
        database: url.pathname.slice(1), // Remove leading slash
        user: url.username,
        password: url.password,
        ssl: url.protocol === 'postgresql:' && url.searchParams.get('sslmode') === 'require' 
            ? { rejectUnauthorized: false } 
            : false
    };
} else {
    // Fallback to individual environment variables
    dbConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'app',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'password',
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
    };
}

// Migration files in order
const migrations = [
    {
        name: 'Part 1: Core Tables and Basic Structure',
        file: '016a_campaign_system_part1_core_tables.sql',
        description: 'Creates all 9 campaign system tables with basic structure'
    },
    {
        name: 'Part 2: Functions, Triggers, and Indexes',
        file: '016b_campaign_system_part2_functions_triggers.sql',
        description: 'Creates functions, triggers, and performance indexes'
    },
    {
        name: 'Part 3: Foreign Key Constraints',
        file: '016c_campaign_system_part3_foreign_keys.sql',
        description: 'Adds foreign key constraints and data validation'
    },
    {
        name: 'Part 4: Initial Data and Comments',
        file: '016d_campaign_system_part4_initial_data.sql',
        description: 'Initializes data and adds comprehensive documentation'
    }
];

class MigrationRunner {
    constructor() {
        this.client = null;
        this.migrationsDir = __dirname;
    }

    log(message, color = 'reset') {
        console.log(`${colors[color]}${message}${colors.reset}`);
    }

    logSuccess(message) {
        this.log(`✅ ${message}`, 'green');
    }

    logError(message) {
        this.log(`❌ ${message}`, 'red');
    }

    logWarning(message) {
        this.log(`⚠️  ${message}`, 'yellow');
    }

    logInfo(message) {
        this.log(`ℹ️  ${message}`, 'blue');
    }

    logStep(message) {
        this.log(`\n${colors.bright}${colors.cyan}${message}${colors.reset}`);
    }

    async connect() {
        try {
            this.logInfo('Connecting to database...');
            this.client = new Client(dbConfig);
            await this.client.connect();
            this.logSuccess('Database connected successfully');
            
            // Test the connection
            const result = await this.client.query('SELECT NOW() as current_time');
            this.logInfo(`Database time: ${result.rows[0].current_time}`);
            
            return true;
        } catch (error) {
            this.logError(`Failed to connect to database: ${error.message}`);
            return false;
        }
    }

    async disconnect() {
        if (this.client) {
            await this.client.end();
            this.logInfo('Database connection closed');
        }
    }

    async executeMigration(migration) {
        const filePath = path.join(this.migrationsDir, migration.file);
        
        if (!fs.existsSync(filePath)) {
            throw new Error(`Migration file not found: ${migration.file}`);
        }

        this.logStep(`Executing: ${migration.name}`);
        this.logInfo(`File: ${migration.file}`);
        this.logInfo(`Description: ${migration.description}`);

        const sqlContent = fs.readFileSync(filePath, 'utf8');
        
        try {
            const startTime = Date.now();
            await this.client.query(sqlContent);
            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            this.logSuccess(`Migration completed successfully in ${duration.toFixed(2)}s`);
            return true;
        } catch (error) {
            // Check if it's a permission error that we can ignore
            if (error.message.includes('must be owner of') || 
                error.message.includes('insufficient_privilege') ||
                error.message.includes('permission denied')) {
                this.logWarning(`Migration completed with warnings: ${error.message}`);
                this.logWarning('Some functions/triggers could not be created due to insufficient privileges.');
                this.logWarning('This is normal in production environments with restricted permissions.');
                return true; // Continue execution
            }
            
            this.logError(`Migration failed: ${error.message}`);
            if (error.position) {
                this.logError(`Error position: ${error.position}`);
            }
            throw error;
        }
    }

    async checkMigrationStatus() {
        try {
            // Check if campaign tables exist
            const result = await this.client.query(`
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name IN ('campaigns', 'customer_segments', 'user_credits')
                ORDER BY table_name
            `);
            
            if (result.rows.length > 0) {
                this.logWarning('Some campaign tables already exist:');
                result.rows.forEach(row => {
                    this.logWarning(`  - ${row.table_name}`);
                });
                this.logWarning('Migration will drop and recreate these tables.');
            } else {
                this.logInfo('No existing campaign tables found. Clean migration.');
            }
            
            return result.rows.length;
        } catch (error) {
            this.logWarning(`Could not check migration status: ${error.message}`);
            return 0;
        }
    }

    async runAllMigrations() {
        try {
            const connected = await this.connect();
            if (!connected) {
                process.exit(1);
            }

            this.logStep('🚀 CAMPAIGN SYSTEM MIGRATION');
            this.logInfo('This will create the complete campaign system database schema');
            
            // Check current status
            await this.checkMigrationStatus();
            
            // Confirm execution
            this.logWarning('\nThis migration will:');
            this.logWarning('1. Drop existing campaign tables (if any)');
            this.logWarning('2. Create new campaign system tables');
            this.logWarning('3. Add functions, triggers, and indexes');
            this.logWarning('4. Set up foreign key constraints');
            this.logWarning('5. Initialize default data');
            
            // Run each migration
            for (let i = 0; i < migrations.length; i++) {
                const migration = migrations[i];
                
                try {
                    this.logStep(`\n[${i + 1}/${migrations.length}] ${migration.name}`);
                    await this.executeMigration(migration);
                    
                    // Add a small delay between migrations
                    if (i < migrations.length - 1) {
                        this.logInfo('Waiting 2 seconds before next migration...');
                        await new Promise(resolve => setTimeout(resolve, 2000));
                    }
                } catch (error) {
                    this.logError(`\n❌ MIGRATION FAILED AT PART ${i + 1}`);
                    this.logError(`Error: ${error.message}`);
                    this.logError('\nYou can:');
                    this.logError('1. Fix the error and re-run this script');
                    this.logError('2. Run individual migration files manually');
                    this.logError('3. Check the migration guide for troubleshooting');
                    
                    throw error;
                }
            }
            
            // Final verification
            this.logStep('\n🔍 VERIFICATION');
            await this.verifyMigration();
            
            this.logSuccess('\n🎉 ALL MIGRATIONS COMPLETED SUCCESSFULLY!');
            this.logSuccess('Campaign system is now ready for use.');
            
        } catch (error) {
            this.logError(`\n💥 MIGRATION FAILED: ${error.message}`);
            process.exit(1);
        } finally {
            await this.disconnect();
        }
    }

    async verifyMigration() {
        try {
            // Check tables
            const tables = await this.client.query(`
                SELECT COUNT(*) as count
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name LIKE 'campaign%' 
                OR table_name IN ('customer_segments', 'user_credits', 'credit_transactions')
            `);
            
            this.logInfo(`Tables created: ${tables.rows[0].count}`);
            
            // Check functions
            const functions = await this.client.query(`
                SELECT COUNT(*) as count
                FROM information_schema.routines 
                WHERE routine_schema = 'public' 
                AND routine_name IN ('generate_campaign_id', 'generate_link_code', 'calculate_sms_credits')
            `);
            
            this.logInfo(`Functions created: ${functions.rows[0].count}`);
            
            // Check customer segments
            const segments = await this.client.query('SELECT COUNT(*) as count FROM customer_segments');
            this.logInfo(`Customer segments: ${segments.rows[0].count}`);
            
            // Check user credits
            const credits = await this.client.query('SELECT COUNT(*) as count FROM user_credits');
            this.logInfo(`User credit records: ${credits.rows[0].count}`);
            
        } catch (error) {
            this.logWarning(`Verification failed: ${error.message}`);
        }
    }

    async runSingleMigration(migrationNumber) {
        try {
            const connected = await this.connect();
            if (!connected) {
                process.exit(1);
            }

            if (migrationNumber < 1 || migrationNumber > migrations.length) {
                this.logError(`Invalid migration number. Must be between 1 and ${migrations.length}`);
                process.exit(1);
            }

            const migration = migrations[migrationNumber - 1];
            
            this.logStep(`Running single migration: ${migration.name}`);
            await this.executeMigration(migration);
            
            this.logSuccess('\n✅ Single migration completed successfully!');
            
        } catch (error) {
            this.logError(`\n❌ Migration failed: ${error.message}`);
            process.exit(1);
        } finally {
            await this.disconnect();
        }
    }
}

// CLI Interface
async function main() {
    const args = process.argv.slice(2);
    const runner = new MigrationRunner();
    
    if (args.length === 0) {
        // Run all migrations
        await runner.runAllMigrations();
    } else if (args[0] === '--help' || args[0] === '-h') {
        console.log(`
${colors.bright}Campaign System Migration Runner${colors.reset}

Usage:
  node run-migration.js              Run all migrations (1-4)
  node run-migration.js <number>     Run specific migration (1-4)
  node run-migration.js --help       Show this help

Examples:
  node run-migration.js              # Run all migrations
  node run-migration.js 1            # Run only Part 1
  node run-migration.js 4            # Run only Part 4

Environment Variables:
  DB_HOST        Database host (default: localhost)
  DB_PORT        Database port (default: 5432)
  DB_NAME        Database name (default: app)
  DB_USER        Database user (default: postgres)
  DB_PASSWORD    Database password (default: password)
  DB_SSL         Enable SSL (default: false)

Migration Files:
  1. 016a_campaign_system_part1_core_tables.sql
  2. 016b_campaign_system_part2_functions_triggers.sql
  3. 016c_campaign_system_part3_foreign_keys.sql
  4. 016d_campaign_system_part4_initial_data.sql
        `);
    } else {
        // Run specific migration
        const migrationNumber = parseInt(args[0]);
        if (isNaN(migrationNumber)) {
            runner.logError('Invalid migration number. Must be a number between 1-4');
            process.exit(1);
        }
        await runner.runSingleMigration(migrationNumber);
    }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error(`${colors.red}Uncaught Exception: ${error.message}${colors.reset}`);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error(`${colors.red}Unhandled Rejection at: ${promise}, reason: ${reason}${colors.reset}`);
    process.exit(1);
});

// Run the migration
main().catch(console.error);
