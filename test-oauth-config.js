const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function testOAuthConfig() {
  try {
    console.log('🔐 TESTING OAUTH CONFIGURATION\n');
    console.log('=' .repeat(50));
    
    // Check environment variables
    console.log('📋 Environment Variables:');
    console.log(`GOOGLE_CLIENT_ID: ${process.env.GOOGLE_CLIENT_ID ? 'Set' : 'Not set'}`);
    console.log(`GOOGLE_CLIENT_SECRET: ${process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'Not set'}`);
    console.log(`API_URL: ${process.env.API_URL || 'Not set'}`);
    console.log(`BASE_DOMAIN: ${process.env.BASE_DOMAIN || 'Not set'}`);
    
    // Test OAuth callback URL
    const apiUrl = process.env.API_URL || 'https://api.biz365.ai';
    const callbackUrl = `${apiUrl}/oauth/google/callback`;
    console.log(`\n📋 OAuth Callback URL: ${callbackUrl}`);
    
    // Test Google OAuth URL
    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (googleClientId) {
      const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
        `client_id=${googleClientId}&` +
        `redirect_uri=${encodeURIComponent(callbackUrl)}&` +
        `scope=profile email&` +
        `response_type=code&` +
        `access_type=offline&` +
        `prompt=consent`;
      
      console.log(`\n📋 Google OAuth URL:`);
      console.log(oauthUrl);
      
      console.log(`\n🔧 To fix the "org_internal" error:`);
      console.log('1. Go to: https://console.cloud.google.com/');
      console.log('2. Navigate to: APIs & Services → Credentials');
      console.log('3. Find your OAuth 2.0 Client ID');
      console.log('4. Change "User type" from "Internal" to "External"');
      console.log('5. Or add corementors00@gmail.com to your organization');
      
    } else {
      console.log('\n❌ GOOGLE_CLIENT_ID not set in environment');
    }
    
    // Check if there are any OAuth users in database
    console.log('\n📋 Checking OAuth users in database...');
    const oauthUsers = await pool.query(`
      SELECT email, provider, created_at 
      FROM app.users 
      WHERE email LIKE '%@gmail.com' OR email LIKE '%@googlemail.com'
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    if (oauthUsers.rows.length > 0) {
      console.log('✅ Found OAuth users:');
      oauthUsers.rows.forEach(user => {
        console.log(`  - ${user.email} (${user.provider || 'unknown'}) - ${user.created_at}`);
      });
    } else {
      console.log('❌ No OAuth users found in database');
    }
    
    console.log('\n🎯 Next Steps:');
    console.log('1. Fix Google OAuth configuration (see steps above)');
    console.log('2. Test OAuth signup again');
    console.log('3. Check if user is created in database');
    
  } catch (error) {
    console.error('❌ Error testing OAuth config:', error);
  } finally {
    await pool.end();
  }
}

testOAuthConfig();
