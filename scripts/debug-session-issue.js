const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'production.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function debugSessionIssue() {
  try {
    console.log('🔍 Debugging OAuth Session Issues...\n');
    console.log('📊 Environment Variables:');
    console.log(`   NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`   COOKIE_DOMAIN: ${process.env.COOKIE_DOMAIN}`);
    console.log(`   CORS_ALLOWED_ORIGINS: ${process.env.CORS_ALLOWED_ORIGINS}`);
    console.log(`   GOOGLE_CLIENT_ID: ${process.env.GOOGLE_CLIENT_ID?.slice(-8)}...`);
    console.log(`   GOOGLE_REDIRECT_URI: ${process.env.OAUTH_GOOGLE_REDIRECT_URI}`);
    console.log(`   OAUTH_SUCCESS_REDIRECT: ${process.env.OAUTH_SUCCESS_REDIRECT}`);
    console.log(`   OAUTH_ERROR_REDIRECT: ${process.env.OAUTH_ERROR_REDIRECT}\n`);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check recent OAuth errors
    console.log('🚨 Recent OAuth Errors (last 24 hours):');
    const oauthErrors = await pool.query(`
      SELECT 
        id,
        error_code,
        error_description,
        provider,
        created_at,
        resolved
      FROM app.oauth_errors
      WHERE created_at > NOW() - INTERVAL '24 hours'
      ORDER BY created_at DESC
      LIMIT 10
    `);

    if (oauthErrors.rows.length > 0) {
      oauthErrors.rows.forEach((error, idx) => {
        console.log(`\n   ${idx + 1}. ${error.error_code} (${error.provider})`);
        console.log(`      Description: ${error.error_description}`);
        console.log(`      Time: ${error.created_at}`);
        console.log(`      Resolved: ${error.resolved}`);
      });
    } else {
      console.log('   ✅ No OAuth errors in the last 24 hours');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check users with Google IDs
    console.log('👥 Users with Google Authentication:');
    const googleUsers = await pool.query(`
      SELECT 
        email,
        google_id,
        first_name,
        last_name,
        created_at,
        last_login_at,
        login_count
      FROM app.users
      WHERE google_id IS NOT NULL
        AND deleted_at IS NULL
      ORDER BY last_login_at DESC NULLS LAST
      LIMIT 10
    `);

    if (googleUsers.rows.length > 0) {
      googleUsers.rows.forEach((user, idx) => {
        console.log(`\n   ${idx + 1}. ${user.email}`);
        console.log(`      Google ID: ${user.google_id}`);
        console.log(`      Name: ${user.first_name} ${user.last_name}`);
        console.log(`      Created: ${user.created_at}`);
        console.log(`      Last Login: ${user.last_login_at || 'Never'}`);
        console.log(`      Login Count: ${user.login_count}`);
      });
    } else {
      console.log('   ⚠️  No users with Google IDs found');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check OAuth accounts table
    console.log('🔗 OAuth Accounts:');
    const oauthAccounts = await pool.query(`
      SELECT 
        oa.provider,
        oa.provider_user_id,
        oa.email_at_provider,
        oa.linked_at,
        u.email as user_email
      FROM app.oauth_accounts oa
      JOIN app.users u ON u.id = oa.user_id
      WHERE oa.provider = 'google'
      ORDER BY oa.linked_at DESC
      LIMIT 10
    `);

    if (oauthAccounts.rows.length > 0) {
      oauthAccounts.rows.forEach((account, idx) => {
        console.log(`\n   ${idx + 1}. ${account.user_email} (${account.provider})`);
        console.log(`      Provider ID: ${account.provider_user_id}`);
        console.log(`      Email at Provider: ${account.email_at_provider}`);
        console.log(`      Linked: ${account.linked_at}`);
      });
    } else {
      console.log('   ⚠️  No OAuth accounts found');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check for potential issues
    console.log('🔍 Potential Issues Analysis:\n');

    // Check for duplicate Google IDs
    const duplicateCheck = await pool.query(`
      SELECT google_id, COUNT(*) as count
      FROM app.users
      WHERE google_id IS NOT NULL
      GROUP BY google_id
      HAVING COUNT(*) > 1
    `);

    if (duplicateCheck.rows.length > 0) {
      console.log('   ❌ DUPLICATE GOOGLE IDs FOUND:');
      duplicateCheck.rows.forEach(dup => {
        console.log(`      Google ID: ${dup.google_id} (${dup.count} users)`);
      });
    } else {
      console.log('   ✅ No duplicate Google IDs found');
    }

    // Check for users with both google_id and oauth_accounts
    const bothCheck = await pool.query(`
      SELECT 
        u.email,
        u.google_id,
        oa.provider_user_id
      FROM app.users u
      JOIN app.oauth_accounts oa ON oa.user_id = u.id
      WHERE u.google_id IS NOT NULL 
        AND oa.provider = 'google'
        AND u.google_id != oa.provider_user_id
    `);

    if (bothCheck.rows.length > 0) {
      console.log('\n   ⚠️  MISMATCHED GOOGLE IDs:');
      bothCheck.rows.forEach(mismatch => {
        console.log(`      Email: ${mismatch.email}`);
        console.log(`      Users.google_id: ${mismatch.google_id}`);
        console.log(`      OAuth.provider_user_id: ${mismatch.provider_user_id}`);
      });
    } else {
      console.log('   ✅ Google ID consistency verified');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Recommendations
    console.log('💡 Recommendations:\n');
    
    if (oauthErrors.rows.length > 0) {
      console.log('   1. 🔧 Fix OAuth Configuration:');
      console.log('      - Verify GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET');
      console.log('      - Check OAUTH_GOOGLE_REDIRECT_URI matches Google Console');
      console.log('      - Ensure CORS_ALLOWED_ORIGINS includes all domains');
    }

    console.log('   2. 🍪 Session Cookie Issues:');
    console.log('      - Verify COOKIE_DOMAIN (.biz365.ai) for cross-subdomain sharing');
    console.log('      - Check sameSite=none for cross-domain OAuth');
    console.log('      - Ensure secure=true in production');

    console.log('   3. 🔍 Debugging Steps:');
    console.log('      - Check browser Network tab for cookie headers');
    console.log('      - Verify Redis session store is working');
    console.log('      - Test OAuth flow in incognito mode');

    console.log('\n✅ Debug analysis completed!\n');

  } catch (error) {
    console.error('❌ Error during debugging:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

debugSessionIssue();