const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function testConnection() {
  const client = await pool.connect();
  
  try {
    console.log('Testing database connection...');
    
    // Test 1: Basic connection
    const result1 = await client.query('SELECT NOW() as current_time');
    console.log('✅ Basic connection works:', result1.rows[0]);
    
    // Test 2: Check if app schema exists
    const result2 = await client.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name = 'app'
    `);
    console.log('✅ App schema exists:', result2.rows.length > 0);
    
    // Test 3: Check if users table exists
    const result3 = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'users'
    `);
    console.log('✅ Users table exists:', result3.rows.length > 0);
    
    // Test 4: Check if otp_requests table exists
    const result4 = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'otp_requests'
    `);
    console.log('✅ OTP requests table exists:', result4.rows.length > 0);
    
    // Test 5: Try to select from users table
    const result5 = await client.query('SELECT COUNT(*) as count FROM app.users');
    console.log('✅ Users table accessible, count:', result5.rows[0].count);
    
    // Test 6: Try to select from otp_requests table
    const result6 = await client.query('SELECT COUNT(*) as count FROM app.otp_requests');
    console.log('✅ OTP requests table accessible, count:', result6.rows[0].count);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('❌ Code:', error.code);
    console.error('❌ Detail:', error.detail);
  } finally {
    client.release();
    await pool.end();
  }
}

testConnection().catch(console.error);
