const { Pool } = require('pg');

async function testOAuthFix() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🧪 Testing OAuth fix for duplicate email handling...');
    
    // Test the handle_oauth_login function with existing user
    const testEmail = 'crunchyenterprise@gmail.com';
    const testGoogleId = '115008243660264995031';
    const testName = 'CRUNCHY ENTERPRISE';
    
    console.log(`Testing with email: ${testEmail}`);
    
    const result = await pool.query(`
      SELECT user_id, organization_id, is_new_user, success, message
      FROM app.handle_oauth_login($1, $2, $3, $4)
    `, [testEmail, testGoogleId, null, testName]);
    
    if (result.rows.length > 0) {
      const row = result.rows[0];
      console.log('✅ OAuth function result:', {
        userId: row.user_id,
        organizationId: row.organization_id,
        isNewUser: row.is_new_user,
        success: row.success,
        message: row.message
      });
      
      if (row.success && !row.is_new_user) {
        console.log('✅ Successfully handled existing user login');
      } else {
        console.log('⚠️ Unexpected result for existing user');
      }
    } else {
      console.log('❌ No result from OAuth function');
    }
    
    // Check if user exists in database
    const userCheck = await pool.query(`
      SELECT id, email, first_name, last_name, google_id, organization_id
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [testEmail]);
    
    if (userCheck.rows.length > 0) {
      const user = userCheck.rows[0];
      console.log('✅ User found in database:', {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        googleId: user.google_id,
        organizationId: user.organization_id
      });
    } else {
      console.log('❌ User not found in database');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testOAuthFix();
