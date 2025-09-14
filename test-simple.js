const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function testSimpleQuery() {
  const client = await pool.connect();
  
  try {
    console.log('Testing simple database queries...');
    
    // Test 1: Basic connection
    const result1 = await client.query('SELECT NOW() as current_time');
    console.log('✅ Database connection works:', result1.rows[0]);
    
    // Test 2: Check users table structure
    const result2 = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    console.log('✅ Users table columns:', result2.rows);
    
    // Test 3: Check otp_requests table structure
    const result3 = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'otp_requests'
      ORDER BY ordinal_position
    `);
    console.log('✅ OTP requests table columns:', result3.rows);
    
    // Test 4: Try to insert into otp_requests
    const testEmail = `test-${Date.now()}@example.com`;
    const testHash = 'test-hash';
    const testExpires = new Date(Date.now() + 600000); // 10 minutes
    
    const result4 = await client.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id, email, purpose
    `, [testEmail, 'test', testHash, testExpires]);
    
    console.log('✅ OTP insert works:', result4.rows[0]);
    
    // Clean up
    await client.query('DELETE FROM app.otp_requests WHERE email = $1', [testEmail]);
    console.log('✅ Cleanup completed');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('❌ Code:', error.code);
    console.error('❌ Detail:', error.detail);
  } finally {
    client.release();
    await pool.end();
  }
}

testSimpleQuery().catch(console.error);
