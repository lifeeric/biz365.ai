const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
});

async function testConnection() {
  try {
    console.log('🔍 Testing database connection...\n');
    
    // Test basic connection
    const result = await pool.query('SELECT NOW() as current_time, version() as db_version');
    console.log('✅ Database connected successfully');
    console.log(`   Current time: ${result.rows[0].current_time}`);
    console.log(`   Database: ${result.rows[0].db_version.split(' ')[0]}`);
    
    // Check current database
    const dbResult = await pool.query('SELECT current_database() as db_name');
    console.log(`   Database name: ${dbResult.rows[0].db_name}`);
    
    // Try to create a simple test table
    console.log('\n🧪 Testing table creation...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS test_migration (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Test table created successfully');
    
    // Check if test table exists
    const tableCheck = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'test_migration'
    `);
    
    if (tableCheck.rows.length > 0) {
      console.log('✅ Test table verified in database');
    } else {
      console.log('❌ Test table not found in database');
    }
    
    // Clean up test table
    await pool.query('DROP TABLE IF EXISTS test_migration');
    console.log('✅ Test table cleaned up');
    
    // Check all tables again
    const allTables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log(`\n📊 Current tables in database: ${allTables.rows.length}`);
    if (allTables.rows.length > 0) {
      allTables.rows.forEach(row => {
        console.log(`   - ${row.table_name}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Database test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testConnection();