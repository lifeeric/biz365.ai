#!/usr/bin/env node

/**
 * Run missing indexes migration
 * This script adds performance indexes for multi-tenant queries
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database configuration
const connectionString = process.env.DATABASE_URL || 'postgresql://app:password@localhost:5432/biz365';

const pool = new Pool({
  connectionString,
  ssl: false, // Set to true in production with proper SSL config
});

async function runMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting missing indexes migration...');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, 'migrations', 'add-missing-indexes.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Split by semicolon and execute each statement
    const statements = migrationSQL
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
    
    console.log(`📝 Found ${statements.length} index creation statements`);
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (statement.trim()) {
        try {
          console.log(`⏳ Creating index ${i + 1}/${statements.length}...`);
          await client.query(statement);
          console.log(`✅ Index ${i + 1} created successfully`);
        } catch (error) {
          if (error.message.includes('already exists')) {
            console.log(`⚠️  Index ${i + 1} already exists, skipping...`);
          } else {
            console.error(`❌ Error creating index ${i + 1}:`, error.message);
            throw error;
          }
        }
      }
    }
    
    console.log('🎉 Missing indexes migration completed successfully!');
    
    // Verify indexes were created
    console.log('\n📊 Verifying created indexes...');
    const indexCheck = await client.query(`
      SELECT indexname, tablename 
      FROM pg_indexes 
      WHERE schemaname = 'app' 
      AND indexname IN (
        'idx_nfc_tags_org',
        'idx_reviews_est',
        'idx_nfc_tags_org_active',
        'idx_reviews_platform',
        'idx_reviews_rating',
        'idx_reviews_created_at',
        'idx_reviews_est_platform',
        'idx_businesses_org',
        'idx_google_business_accounts_org'
      )
      ORDER BY tablename, indexname
    `);
    
    console.log('✅ Created indexes:');
    indexCheck.rows.forEach(row => {
      console.log(`   - ${row.indexname} on ${row.tablename}`);
    });
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

// Run the migration
runMigration().catch(console.error);
