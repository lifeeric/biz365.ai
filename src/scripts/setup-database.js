#!/usr/bin/env node

/**
 * Database Setup Script for Biz365
 * 
 * This script sets up all the necessary database tables for the integrated features:
 * - Campaigns and Auto Campaigns
 * - WhatsApp Chat (Threads and Messages)
 * - Loyalty Programs and Customer Status
 * - Users and Authentication
 * - Email System
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Database configuration
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'biz365',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Migration files in order
const migrations = [
  '20240129000000-create-campaigns.js',
  '20240129000001-create-auto-campaigns.js',
  '20240129000002-create-chat-threads.js',
  '20240129000003-create-chat-messages.js',
  '20240129000004-create-loyalty-programs.js',
  '20240129000005-create-users.js',
  '20240129000006-create-loyalty-transactions.js',
  '20240129000007-create-customer-loyalty-status.js'
];

async function runMigrations() {
  console.log('🚀 Starting database setup...\n');
  
  try {
    // Test database connection
    console.log('📡 Testing database connection...');
    await pool.query('SELECT NOW()');
    console.log('✅ Database connection successful\n');

    // Create migrations table if it doesn't exist
    console.log('📋 Setting up migrations tracking...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log('✅ Migrations tracking ready\n');

    // Get already executed migrations
    const executedMigrations = await pool.query('SELECT filename FROM migrations');
    const executedFilenames = executedMigrations.rows.map(row => row.filename);

    // Run pending migrations
    for (const migrationFile of migrations) {
      if (executedFilenames.includes(migrationFile)) {
        console.log(`⏭️  Skipping ${migrationFile} (already executed)`);
        continue;
      }

      console.log(`🔄 Running migration: ${migrationFile}`);
      
      try {
        // Load migration file
        const migrationPath = path.join(__dirname, '../migrations', migrationFile);
        const migration = require(migrationPath);
        
        // Execute migration
        await migration.up(pool, require('sequelize'));
        
        // Record migration as executed
        await pool.query('INSERT INTO migrations (filename) VALUES ($1)', [migrationFile]);
        
        console.log(`✅ Migration ${migrationFile} completed successfully`);
      } catch (error) {
        console.error(`❌ Error running migration ${migrationFile}:`, error.message);
        throw error;
      }
    }

    console.log('\n🎉 All migrations completed successfully!');
    
    // Verify tables exist
    console.log('\n🔍 Verifying tables...');
    const tables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    
    console.log('📊 Created tables:');
    tables.rows.forEach(row => {
      console.log(`   - ${row.table_name}`);
    });

    // Show table counts
    console.log('\n📈 Table information:');
    for (const table of tables.rows) {
      const countResult = await pool.query(`SELECT COUNT(*) as count FROM ${table.table_name}`);
      console.log(`   - ${table.table_name}: ${countResult.rows[0].count} records`);
    }

  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the setup
if (require.main === module) {
  runMigrations();
}

module.exports = { runMigrations };
