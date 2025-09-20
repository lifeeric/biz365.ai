const { Pool } = require('pg');

async function testFunctionDirect() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🧪 Testing handle_oauth_login function directly...');
    
    const testEmail = 'crunchyenterprise@gmail.com';
    const testGoogleId = '115008243660264995031';
    const testName = 'CRUNCHY ENTERPRISE';
    
    // First, let's check if the user exists manually
    console.log('1. Checking if user exists manually...');
    const userCheck = await pool.query(`
      SELECT * FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [testEmail]);
    
    console.log(`Found ${userCheck.rows.length} users`);
    if (userCheck.rows.length > 0) {
      console.log('User exists:', userCheck.rows[0].id);
    }
    
    // Now test the function
    console.log('\n2. Testing handle_oauth_login function...');
    const result = await pool.query(`
      SELECT user_id, organization_id, is_new_user, success, message
      FROM app.handle_oauth_login($1, $2, $3, $4)
    `, [testEmail, testGoogleId, null, testName]);
    
    console.log('Function result:', result.rows[0]);
    
    // Let's also test with a different email to see if the function works for new users
    console.log('\n3. Testing with new email...');
    const newEmail = 'test-new-user@example.com';
    const newResult = await pool.query(`
      SELECT user_id, organization_id, is_new_user, success, message
      FROM app.handle_oauth_login($1, $2, $3, $4)
    `, [newEmail, 'test-google-id', null, 'Test User']);
    
    console.log('New user result:', newResult.rows[0]);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Error code:', error.code);
    console.error('Error constraint:', error.constraint);
  } finally {
    await pool.end();
  }
}

testFunctionDirect();
