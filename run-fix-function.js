const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function runFixFunction() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🔧 Running OAuth function fix...');
    
    // Read and execute the fixed function
    const migrationSQL = fs.readFileSync(path.join(__dirname, 'migrations', 'fix-oauth-login-function.sql'), 'utf8');
    await pool.query(migrationSQL);
    
    console.log('✅ OAuth function fixed successfully!');
    
    // Test the fixed function
    console.log('\n🧪 Testing the fixed function...');
    const testEmail = 'crunchyenterprise@gmail.com';
    const testGoogleId = '115008243660264995031';
    const testName = 'CRUNCHY ENTERPRISE';
    
    const result = await pool.query(`
      SELECT user_id, organization_id, is_new_user, success, message
      FROM app.handle_oauth_login($1, $2, $3, $4)
    `, [testEmail, testGoogleId, null, testName]);
    
    console.log('Fixed function result:', result.rows[0]);
    
    if (result.rows[0].success) {
      console.log('✅ Function is now working correctly!');
    } else {
      console.log('❌ Function still has issues:', result.rows[0].message);
    }
    
  } catch (error) {
    console.error('❌ Fix failed:', error.message);
    console.error('Error code:', error.code);
  } finally {
    await pool.end();
  }
}

runFixFunction();
