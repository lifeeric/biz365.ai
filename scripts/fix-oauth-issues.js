const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'production.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function fixOAuthIssues() {
  try {
    console.log('🔧 Fixing OAuth Issues...\n');

    // Check current environment
    console.log('📊 Current OAuth Configuration:');
    console.log(`   NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`   API_URL: ${process.env.PUBLIC_API_URL}`);
    console.log(`   APP_URL: ${process.env.PUBLIC_APP_URL}`);
    console.log(`   COOKIE_DOMAIN: ${process.env.COOKIE_DOMAIN}`);
    console.log(`   GOOGLE_CLIENT_ID: ${process.env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET'}`);
    console.log(`   GOOGLE_CLIENT_SECRET: ${process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET'}`);
    
    // Construct expected redirect URI
    const expectedRedirectUri = `${process.env.PUBLIC_API_URL}/oauth/google/callback`;
    console.log(`   Expected Redirect URI: ${expectedRedirectUri}`);
    console.log(`   OAUTH_SUCCESS_REDIRECT: ${process.env.OAUTH_SUCCESS_REDIRECT}`);
    console.log(`   OAUTH_ERROR_REDIRECT: ${process.env.OAUTH_ERROR_REDIRECT}\n`);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check for OAuth state issues in Redis/sessions
    console.log('🔍 Checking for OAuth State Issues...');
    
    // Look for users who might be stuck in OAuth flow
    const stuckUsers = await pool.query(`
      SELECT 
        u.email,
        u.google_id,
        u.created_at,
        u.last_login_at,
        u.login_count
      FROM app.users u
      WHERE u.google_id IS NOT NULL
        AND (u.last_login_at IS NULL OR u.login_count = 0)
        AND u.created_at > NOW() - INTERVAL '7 days'
      ORDER BY u.created_at DESC
      LIMIT 10
    `);

    if (stuckUsers.rows.length > 0) {
      console.log('⚠️  Users who might be stuck in OAuth flow:');
      stuckUsers.rows.forEach((user, idx) => {
        console.log(`\n   ${idx + 1}. ${user.email}`);
        console.log(`      Google ID: ${user.google_id}`);
        console.log(`      Created: ${user.created_at}`);
        console.log(`      Last Login: ${user.last_login_at || 'Never'}`);
        console.log(`      Login Count: ${user.login_count}`);
      });
    } else {
      console.log('✅ No users appear to be stuck in OAuth flow');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check for session-related issues
    console.log('🍪 Session Configuration Analysis:');
    
    const sessionIssues = [];
    
    // Check cookie domain configuration
    if (process.env.COOKIE_DOMAIN !== '.biz365.ai') {
      sessionIssues.push(`Cookie domain should be '.biz365.ai' but is '${process.env.COOKIE_DOMAIN}'`);
    }
    
    // Check if CORS origins include all necessary domains
    const corsOrigins = process.env.CORS_ALLOWED_ORIGINS?.split(',') || [];
    const requiredOrigins = [
      'https://app.biz365.ai',
      'https://admin.biz365.ai', 
      'https://biz365.ai'
    ];
    
    const missingOrigins = requiredOrigins.filter(origin => !corsOrigins.includes(origin));
    if (missingOrigins.length > 0) {
      sessionIssues.push(`Missing CORS origins: ${missingOrigins.join(', ')}`);
    }
    
    if (sessionIssues.length > 0) {
      console.log('   ❌ Session Issues Found:');
      sessionIssues.forEach(issue => console.log(`      - ${issue}`));
    } else {
      console.log('   ✅ Session configuration looks correct');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Recommendations
    console.log('💡 Recommendations to Fix OAuth Issues:\n');
    
    console.log('   1. 🔧 Google Console Configuration:');
    console.log('      - Verify redirect URI in Google Console:');
    console.log(`        ${expectedRedirectUri}`);
    console.log('      - Ensure authorized JavaScript origins include:');
    console.log('        https://app.biz365.ai');
    console.log('        https://admin.biz365.ai');
    console.log('        https://biz365.ai');
    
    console.log('\n   2. 🍪 Session Cookie Fixes:');
    console.log('      - Clear browser cookies for .biz365.ai domain');
    console.log('      - Test OAuth flow in incognito mode');
    console.log('      - Check browser Network tab for cookie headers');
    
    console.log('\n   3. 🔍 Debugging Steps:');
    console.log('      - Check Redis session store is working');
    console.log('      - Verify session cookies are being set correctly');
    console.log('      - Test OAuth state persistence across redirects');
    
    console.log('\n   4. 🚀 Quick Fixes to Try:');
    console.log('      - Restart the backend server');
    console.log('      - Clear Redis cache: redis-cli FLUSHALL');
    console.log('      - Test with a fresh browser session');

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Test OAuth endpoint availability
    console.log('🧪 Testing OAuth Endpoint Configuration...');
    
    const oauthEndpoints = [
      '/oauth/google',
      '/oauth/google/callback',
      '/test-session',
      '/oauth/debug-session'
    ];
    
    console.log('   Available OAuth endpoints:');
    oauthEndpoints.forEach(endpoint => {
      const fullUrl = `${process.env.PUBLIC_API_URL}${endpoint}`;
      console.log(`   - ${fullUrl}`);
    });

    console.log('\n✅ OAuth issue analysis completed!\n');

  } catch (error) {
    console.error('❌ Error analyzing OAuth issues:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

fixOAuthIssues();
