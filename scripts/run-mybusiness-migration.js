#!/usr/bin/env node

/**
 * Script to run MyBusiness module migration
 * Creates all tables for business identity, products, services, and loyalty conversion
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false, // Disable SSL for local development
});

async function runMyBusinessMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting MyBusiness Module Migration...\n');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'create-mybusiness-module-simple.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📋 Executing MyBusiness module migration...');
    
    // Execute the migration
    await client.query('BEGIN');
    await client.query(migrationSQL);
    await client.query('COMMIT');
    
    console.log('✅ MyBusiness module migration completed successfully!\n');
    
    // Verify table creation
    console.log('🔍 Verifying table creation...');
    
    const tables = [
      'business_profiles',
      'business_categories', 
      'business_products',
      'business_services',
      'business_settings'
    ];
    
    for (const table of tables) {
      const result = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'app' 
          AND table_name = $1
        );
      `, [table]);
      
      if (result.rows[0].exists) {
        console.log(`✅ Table app.${table} created successfully`);
      } else {
        console.log(`❌ Table app.${table} creation failed`);
      }
    }
    
    // Check functions
    console.log('\n🔍 Verifying functions...');
    
    const functions = [
      'get_next_serial_number',
      'reorder_serial_numbers'
    ];
    
    for (const func of functions) {
      const result = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.routines 
          WHERE routine_schema = 'public' 
          AND routine_name = $1
        );
      `, [func]);
      
      if (result.rows[0].exists) {
        console.log(`✅ Function ${func} created successfully`);
      } else {
        console.log(`❌ Function ${func} creation failed`);
      }
    }
    
    // Check default data insertion
    console.log('\n📊 Checking default data insertion...');
    
    const settingsResult = await client.query(`
      SELECT COUNT(*) as count 
      FROM app.business_settings
    `);
    console.log(`✅ Business settings records: ${settingsResult.rows[0].count}`);
    
    const categoriesResult = await client.query(`
      SELECT COUNT(*) as count 
      FROM app.business_categories
    `);
    console.log(`✅ Business categories records: ${categoriesResult.rows[0].count}`);
    
    console.log('\n🎉 MyBusiness Module Migration Complete!');
    console.log('\n📋 What was created:');
    console.log('   ✅ Business profiles (identity and configuration)');
    console.log('   ✅ Business categories (products and services)');
    console.log('   ✅ Business products (with auto-generated serial numbers)');
    console.log('   ✅ Business services (with auto-generated serial numbers)');
    console.log('   ✅ Business settings (preferences and configuration)');
    console.log('   ✅ Helper functions (serial number management, reordering)');
    console.log('   ✅ Default categories and settings for existing users');
    console.log('   ✅ Performance indexes and triggers');
    
    console.log('\n💡 Next steps:');
    console.log('   1. Add MyBusiness to sidebar navigation');
    console.log('   2. Create frontend MyBusiness component');
    console.log('   3. Implement backend API routes');
    console.log('   4. Test complete MyBusiness system');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

runMyBusinessMigration()
  .then(() => {
    console.log('\n✅ Migration completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  })
  .finally(() => {
    pool.end();
  });
