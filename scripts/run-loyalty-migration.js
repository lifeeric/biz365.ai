#!/usr/bin/env node

/**
 * Script to run the loyalty tracking system migration
 * Creates comprehensive loyalty tracking tables and initial data
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function runLoyaltyMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting Loyalty Tracking System Migration...\n');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'create-loyalty-tracking-system.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📋 Executing loyalty tracking system migration...');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    console.log('✅ Loyalty tracking system migration completed successfully!\n');
    
    // Verify the tables were created
    console.log('🔍 Verifying table creation...');
    
    const tables = [
      'loyalty_programs',
      'loyalty_tiers', 
      'customer_loyalty_balances',
      'loyalty_transactions',
      'loyalty_rules'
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
        console.log(`❌ Table app.${table} was not created`);
      }
    }
    
    // Check for existing organizations and loyalty programs
    console.log('\n📊 Checking organization setup...');
    
    const orgResult = await client.query(`
      SELECT 
        o.id,
        o.name,
        lp.id as loyalty_program_id,
        lp.program_name,
        lp.points_per_dollar,
        lp.dollar_per_point
      FROM app.organizations o
      LEFT JOIN app.loyalty_programs lp ON o.id = lp.organization_id
      ORDER BY o.name;
    `);
    
    if (orgResult.rows.length > 0) {
      console.log(`✅ Found ${orgResult.rows.length} organization(s) with loyalty programs:`);
      orgResult.rows.forEach(org => {
        console.log(`   - ${org.name}: ${org.program_name} (${org.points_per_dollar} pts/$1)`);
      });
    } else {
      console.log('⚠️  No organizations found');
    }
    
    // Check for existing customers
    console.log('\n👥 Checking customer data...');
    
    const customerResult = await client.query(`
      SELECT COUNT(*) as total_customers
      FROM app.customers;
    `);
    
    const totalCustomers = parseInt(customerResult.rows[0].total_customers);
    console.log(`✅ Found ${totalCustomers} existing customers`);
    
    if (totalCustomers > 0) {
      console.log('\n💡 Next steps:');
      console.log('   1. Run the loyalty balance initialization script');
      console.log('   2. Update existing customers with loyalty balances');
      console.log('   3. Test the loyalty tracking system');
    }
    
    console.log('\n🎉 Loyalty Tracking System Migration Complete!');
    console.log('\n📋 What was created:');
    console.log('   ✅ Loyalty programs configuration');
    console.log('   ✅ Customer loyalty balances (mobile number as unique key)');
    console.log('   ✅ Loyalty transactions history');
    console.log('   ✅ Loyalty tiers and rules engine');
    console.log('   ✅ Auto-update triggers');
    console.log('   ✅ Performance indexes');
    console.log('   ✅ Default loyalty programs for all organizations');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run the migration
runLoyaltyMigration()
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
