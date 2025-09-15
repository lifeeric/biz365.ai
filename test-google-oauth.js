const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function testGoogleOAuth() {
  try {
    console.log('🔐 TESTING GOOGLE OAUTH CONFIGURATION\n');
    console.log('=' .repeat(60));
    
    // OAuth configuration
    const googleClientId = '837428872880-5kslhpqp6uqb8hml51aatvrfapqr21a2.apps.googleusercontent.com';
    const callbackUrl = 'https://api.biz365.ai/oauth/google/callback';
    
    console.log('📋 Current OAuth Configuration:');
    console.log(`Client ID: ${googleClientId}`);
    console.log(`Callback URL: ${callbackUrl}`);
    
    // Generate test OAuth URL
    const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${googleClientId}&` +
      `redirect_uri=${encodeURIComponent(callbackUrl)}&` +
      `scope=profile email&` +
      `response_type=code&` +
      `access_type=offline&` +
      `prompt=consent&` +
      `state=test_state_123`;
    
    console.log('\n🔗 Test OAuth URL:');
    console.log(oauthUrl);
    
    console.log('\n📋 To fix the "org_internal" error:');
    console.log('1. Go to: https://console.cloud.google.com/');
    console.log('2. Navigate to: APIs & Services → OAuth consent screen');
    console.log('3. Click "EDIT APP"');
    console.log('4. Change "User type" from "Internal" to "External"');
    console.log('5. Click "SAVE" and "PUBLISH APP"');
    
    console.log('\n📋 Alternative (if keeping Internal):');
    console.log('1. Go to: IAM & Admin → IAM');
    console.log('2. Add user: corementors00@gmail.com');
    console.log('3. Assign role: Viewer');
    console.log('4. Go to: OAuth consent screen → Test users');
    console.log('5. Add: corementors00@gmail.com');
    
    // Check if there are any users in the database
    console.log('\n📋 Checking users in database...');
    const users = await pool.query(`
      SELECT email, first_name, last_name, created_at 
      FROM app.users 
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    if (users.rows.length > 0) {
      console.log('✅ Found users:');
      users.rows.forEach(user => {
        console.log(`  - ${user.email} (${user.first_name} ${user.last_name}) - ${user.created_at}`);
      });
    } else {
      console.log('❌ No users found in database');
    }
    
    console.log('\n🎯 After fixing the OAuth configuration:');
    console.log('1. Test the OAuth URL above');
    console.log('2. Complete Google signup flow');
    console.log('3. Check if user is created in database');
    console.log('4. Verify user can access dashboard');
    
  } catch (error) {
    console.error('❌ Error testing Google OAuth:', error);
  } finally {
    await pool.end();
  }
}

testGoogleOAuth();
