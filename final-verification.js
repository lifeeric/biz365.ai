const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
});

async function finalVerification() {
  try {
    console.log('🔍 FINAL DATABASE VERIFICATION\n');
    
    // Check database connection and info
    const dbInfo = await pool.query('SELECT current_database() as db_name, current_user as db_user, version() as db_version');
    console.log('📊 Database Information:');
    console.log(`   Database: ${dbInfo.rows[0].db_name}`);
    console.log(`   User: ${dbInfo.rows[0].db_user}`);
    console.log(`   Version: ${dbInfo.rows[0].db_version.split(' ')[0]}\n`);
    
    // Check all tables
    const allTables = await pool.query(`
      SELECT table_name, table_type 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log(`📋 All Tables in Database (${allTables.rows.length} total):`);
    if (allTables.rows.length > 0) {
      allTables.rows.forEach(row => {
        console.log(`   - ${row.table_name} (${row.table_type})`);
      });
    } else {
      console.log('   ❌ No tables found in database');
    }
    
    // Check if campaign tables exist
    const campaignTables = allTables.rows.filter(row => 
      row.table_name.includes('campaign') || 
      row.table_name.includes('credit') || 
      row.table_name.includes('subscription')
    );
    
    console.log(`\n🎯 Campaign System Tables (${campaignTables.length} found):`);
    if (campaignTables.length > 0) {
      campaignTables.forEach(row => {
        console.log(`   ✅ ${row.table_name}`);
      });
    } else {
      console.log('   ❌ No campaign system tables found');
    }
    
    // Try to create a test table to verify permissions
    console.log('\n🧪 Testing table creation permissions...');
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS test_permissions (
          id SERIAL PRIMARY KEY,
          test_field VARCHAR(100)
        )
      `);
      console.log('   ✅ Table creation permissions: OK');
      
      // Check if test table was created
      const testTable = await pool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'test_permissions'
      `);
      
      if (testTable.rows.length > 0) {
        console.log('   ✅ Test table verified in database');
      } else {
        console.log('   ❌ Test table not found after creation');
      }
      
      // Clean up test table
      await pool.query('DROP TABLE IF EXISTS test_permissions');
      console.log('   ✅ Test table cleaned up');
      
    } catch (error) {
      console.log(`   ❌ Table creation test failed: ${error.message}`);
    }
    
    // Check environment variables
    console.log('\n🔧 Environment Variables:');
    console.log(`   DATABASE_URL: ${process.env.DATABASE_URL ? 'SET' : 'NOT SET'}`);
    console.log(`   DB_HOST: ${process.env.DB_HOST || 'NOT SET'}`);
    console.log(`   DB_PORT: ${process.env.DB_PORT || 'NOT SET'}`);
    console.log(`   DB_NAME: ${process.env.DB_NAME || 'NOT SET'}`);
    console.log(`   DB_USER: ${process.env.DB_USER || 'NOT SET'}`);
    console.log(`   DB_PASSWORD: ${process.env.DB_PASSWORD ? 'SET' : 'NOT SET'}`);
    
    // Final assessment
    console.log('\n📊 FINAL ASSESSMENT:');
    if (campaignTables.length > 0) {
      console.log('✅ Campaign system tables are present');
      console.log('✅ Database migration appears to be successful');
    } else if (allTables.rows.length > 0) {
      console.log('⚠️  Campaign system tables not found, but other tables exist');
      console.log('❌ Database migration may have failed or tables created in different database');
    } else {
      console.log('❌ No tables found in database');
      console.log('❌ Database migration appears to have failed');
    }
    
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
  } finally {
    await pool.end();
  }
}

finalVerification();
