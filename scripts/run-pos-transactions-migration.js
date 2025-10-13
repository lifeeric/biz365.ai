#!/usr/bin/env node

/**
 * Run POS Transactions Table Migration
 * Creates the pos_transactions table for storing POS purchase history
 */

require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function runMigration() {
  try {
    console.log('🚀 Running POS Transactions Table Migration...\n');
    
    // Read the migration SQL file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'create-pos-transactions-table.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Execute the migration
    await pool.query(migrationSQL);
    
    console.log('✅ POS Transactions table created successfully!');
    console.log('✅ Indexes created successfully!');
    console.log('✅ Customer transaction summary view created!');
    
    // Verify the table was created
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'pos_transactions'
      );
    `);
    
    if (tableCheck.rows[0].exists) {
      console.log('\n✅ Verification: pos_transactions table exists in app schema');
      
      // Get column count
      const columnCount = await pool.query(`
        SELECT COUNT(*) as count
        FROM information_schema.columns
        WHERE table_schema = 'app' 
        AND table_name = 'pos_transactions';
      `);
      
      console.log(`✅ Table has ${columnCount.rows[0].count} columns`);
      
      // Get index count
      const indexCount = await pool.query(`
        SELECT COUNT(*) as count
        FROM pg_indexes
        WHERE schemaname = 'app' 
        AND tablename = 'pos_transactions';
      `);
      
      console.log(`✅ Table has ${indexCount.rows[0].count} indexes`);
    }
    
    console.log('\n🎉 Migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();
