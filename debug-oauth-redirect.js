const { Pool } = require('pg');
require('dotenv').config();

async function debugOAuthRedirect() {
  console.log('🔍 DEBUGGING OAUTH REDIRECT ISSUE\n');
  console.log('='.repeat(60));
  
  try {
    // Connect to database
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL
    });
    
    console.log('1️⃣ Checking OAuth redirect configuration...');
    console.log('OAUTH_SUCCESS_REDIRECT:', process.env.OAUTH_SUCCESS_REDIRECT || 'https://app.biz365.ai');
    console.log('OAUTH_ONBOARDING_REDIRECT:', process.env.OAUTH_ONBOARDING_REDIRECT || 'https://app.biz365.ai/onboarding/step1');
    console.log('OAUTH_ERROR_REDIRECT:', process.env.OAUTH_ERROR_REDIRECT || 'https://app.biz365.ai/auth/error');
    
    console.log('\n2️⃣ Checking recent Google OAuth users...');
    const recentUsers = await pool.query(`
      SELECT 
        id, email, first_name, last_name, name, full_name,
        google_id, apple_id, email_verified_at, onboarding_completed,
        created_at, updated_at
      FROM app.users 
      WHERE google_id IS NOT NULL 
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    console.log(`Found ${recentUsers.rows.length} recent Google OAuth users:`);
    recentUsers.rows.forEach((user, index) => {
      console.log(`\nUser ${index + 1}:`);
      console.log(`  ID: ${user.id}`);
      console.log(`  Email: ${user.email}`);
      console.log(`  Name: ${user.name || user.full_name || 'N/A'}`);
      console.log(`  Google ID: ${user.google_id}`);
      console.log(`  Onboarding Completed: ${user.onboarding_completed}`);
      console.log(`  Email Verified: ${user.email_verified_at ? 'Yes' : 'No'}`);
      console.log(`  Created: ${user.created_at}`);
    });
    
    console.log('\n3️⃣ Checking OAuth accounts...');
    const oauthAccounts = await pool.query(`
      SELECT 
        oa.id, oa.user_id, oa.provider, oa.provider_user_id,
        oa.email_at_provider, oa.name_at_provider, oa.linked_at,
        u.email, u.name, u.onboarding_completed
      FROM app.oauth_accounts oa
      JOIN app.users u ON oa.user_id = u.id
      WHERE oa.provider = 'google'
      ORDER BY oa.linked_at DESC
      LIMIT 5
    `);
    
    console.log(`Found ${oauthAccounts.rows.length} Google OAuth accounts:`);
    oauthAccounts.rows.forEach((account, index) => {
      console.log(`\nAccount ${index + 1}:`);
      console.log(`  User ID: ${account.user_id}`);
      console.log(`  Email: ${account.email}`);
      console.log(`  Provider User ID: ${account.provider_user_id}`);
      console.log(`  Name at Provider: ${account.name_at_provider}`);
      console.log(`  Onboarding Completed: ${account.onboarding_completed}`);
      console.log(`  Linked At: ${account.linked_at}`);
    });
    
    console.log('\n4️⃣ Checking specific user: cmwork4ai@gmail.com');
    const specificUser = await pool.query(`
      SELECT 
        id, email, first_name, last_name, name, full_name,
        google_id, apple_id, email_verified_at, onboarding_completed,
        created_at, updated_at
      FROM app.users 
      WHERE email = 'cmwork4ai@gmail.com'
    `);
    
    if (specificUser.rows.length > 0) {
      const user = specificUser.rows[0];
      console.log('User found:');
      console.log(`  ID: ${user.id}`);
      console.log(`  Email: ${user.email}`);
      console.log(`  Name: ${user.name || user.full_name || 'N/A'}`);
      console.log(`  Google ID: ${user.google_id || 'Not set'}`);
      console.log(`  Onboarding Completed: ${user.onboarding_completed}`);
      console.log(`  Email Verified: ${user.email_verified_at ? 'Yes' : 'No'}`);
      console.log(`  Created: ${user.created_at}`);
      
      // Check what redirect URL would be used
      const redirectUrl = user.onboarding_completed 
        ? (process.env.OAUTH_SUCCESS_REDIRECT || 'https://app.biz365.ai')
        : (process.env.OAUTH_ONBOARDING_REDIRECT || 'https://app.biz365.ai/onboarding/step1');
      
      console.log(`\n  Expected Redirect URL: ${redirectUrl}`);
      
      if (!user.onboarding_completed) {
        console.log('  ⚠️  User will be redirected to onboarding because onboarding_completed is false');
      } else {
        console.log('  ✅ User will be redirected to dashboard because onboarding_completed is true');
      }
    } else {
      console.log('❌ User cmwork4ai@gmail.com not found in database');
    }
    
    console.log('\n5️⃣ Checking organizations for the user...');
    if (specificUser.rows.length > 0) {
      const userId = specificUser.rows[0].id;
      const userOrgs = await pool.query(`
        SELECT 
          o.id, o.name, o.slug, o.is_demo,
          om.role, om.status, om.joined_at
        FROM app.organizations o
        JOIN app.organization_members om ON o.id = om.organization_id
        WHERE om.user_id = $1
      `, [userId]);
      
      console.log(`Found ${userOrgs.rows.length} organizations for user:`);
      userOrgs.rows.forEach((org, index) => {
        console.log(`\nOrganization ${index + 1}:`);
        console.log(`  ID: ${org.id}`);
        console.log(`  Name: ${org.name}`);
        console.log(`  Slug: ${org.slug || 'N/A'}`);
        console.log(`  Is Demo: ${org.is_demo}`);
        console.log(`  Role: ${org.role}`);
        console.log(`  Status: ${org.status}`);
        console.log(`  Joined: ${org.joined_at}`);
      });
    }
    
    console.log('\n✅ OAuth redirect debugging completed');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

// Run the debug
debugOAuthRedirect().catch(console.error);
