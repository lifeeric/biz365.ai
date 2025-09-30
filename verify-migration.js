const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
});

async function checkTables() {
  try {
    console.log('🔍 Verifying Campaign System Migration...\n');
    
    // Check campaign system tables
    const tables = await pool.query(`
      SELECT table_name, table_type 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN (
        'campaigns', 'campaign_templates', 'user_credits', 'credit_transactions',
        'campaign_links', 'campaign_performance', 'admin_campaign_management',
        'credit_system_config', 'subscription_plans', 'user_subscriptions', 'credit_purchases'
      )
      ORDER BY table_name;
    `);
    
    console.log('✅ Campaign System Tables:');
    tables.rows.forEach(row => {
      console.log(`  - ${row.table_name} (${row.table_type})`);
    });
    
    // Check functions
    const functions = await pool.query(`
      SELECT routine_name, routine_type
      FROM information_schema.routines 
      WHERE routine_schema = 'public' 
      AND (routine_name LIKE '%campaign%' OR routine_name LIKE '%credit%')
      ORDER BY routine_name;
    `);
    
    console.log('\n✅ Campaign System Functions:');
    functions.rows.forEach(row => {
      console.log(`  - ${row.routine_name} (${row.routine_type})`);
    });
    
    // Check credit system config
    const config = await pool.query(`
      SELECT config_key, is_active 
      FROM credit_system_config 
      ORDER BY config_key;
    `);
    
    console.log('\n✅ Credit System Configuration:');
    config.rows.forEach(row => {
      console.log(`  - ${row.config_key} (active: ${row.is_active})`);
    });
    
    // Check subscription plans
    const plans = await pool.query(`
      SELECT plan_name, plan_type, monthly_price, is_active 
      FROM subscription_plans 
      ORDER BY monthly_price;
    `);
    
    console.log('\n✅ Subscription Plans:');
    plans.rows.forEach(row => {
      console.log(`  - ${row.plan_name} (${row.plan_type}): $${row.monthly_price}/month (active: ${row.is_active})`);
    });
    
    // Check customer segments
    const segments = await pool.query(`
      SELECT COUNT(*) as count FROM customer_segments;
    `);
    
    console.log(`\n✅ Customer Segments: ${segments.rows[0].count} segments created`);
    
    // Check user credits
    const userCredits = await pool.query(`
      SELECT COUNT(*) as count FROM user_credits;
    `);
    
    console.log(`\n✅ User Credits: ${userCredits.rows[0].count} credit records`);
    
    console.log('\n🎉 Database verification completed successfully!');
    console.log('\n📊 Migration Summary:');
    console.log(`  - Tables Created: ${tables.rows.length}/11`);
    console.log(`  - Functions Created: ${functions.rows.length}`);
    console.log(`  - Config Settings: ${config.rows.length}`);
    console.log(`  - Subscription Plans: ${plans.rows.length}`);
    console.log(`  - Customer Segments: ${segments.rows[0].count}`);
    console.log(`  - User Credit Records: ${userCredits.rows[0].count}`);
    
  } catch (error) {
    console.error('❌ Database verification failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkTables();
