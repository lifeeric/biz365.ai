const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkOAuthDatabase() {
  try {
    console.log('🔍 Checking OAuth Database Structure...');
    
    // 1. Check if oauth_accounts table exists
    console.log('\n1️⃣ Checking oauth_accounts table...');
    const oauthTableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
      );
    `);
    
    if (oauthTableExists.rows[0].exists) {
      console.log('✅ oauth_accounts table exists');
      
      // Get table structure
      const oauthStructure = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
        ORDER BY ordinal_position
      `);
      
      console.log('📊 OAuth accounts table structure:');
      oauthStructure.rows.forEach(col => {
        console.log(`   ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
      });
    } else {
      console.log('❌ oauth_accounts table does not exist!');
    }
    
    // 2. Check if organization_members table exists
    console.log('\n2️⃣ Checking organization_members table...');
    const orgMembersTableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'organization_members'
      );
    `);
    
    if (orgMembersTableExists.rows[0].exists) {
      console.log('✅ organization_members table exists');
      
      const orgMembersStructure = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'organization_members'
        ORDER BY ordinal_position
      `);
      
      console.log('📊 Organization members table structure:');
      orgMembersStructure.rows.forEach(col => {
        console.log(`   ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
      });
    } else {
      console.log('❌ organization_members table does not exist!');
    }
    
    // 3. Check current OAuth accounts
    console.log('\n3️⃣ Checking current OAuth accounts...');
    try {
      const oauthAccounts = await pool.query(`
        SELECT user_id, provider, provider_user_id, email_at_provider, name_at_provider, linked_at
        FROM app.oauth_accounts 
        ORDER BY linked_at DESC 
        LIMIT 10
      `);
      
      console.log(`📊 Found ${oauthAccounts.rows.length} OAuth accounts:`);
      oauthAccounts.rows.forEach((account, index) => {
        console.log(`   ${index + 1}. ${account.provider} - ${account.email_at_provider} (${account.name_at_provider}) - ${account.linked_at}`);
      });
    } catch (error) {
      console.log('❌ Error querying OAuth accounts:', error.message);
    }
    
    // 4. Check organization members
    console.log('\n4️⃣ Checking organization members...');
    try {
      const orgMembers = await pool.query(`
        SELECT om.user_id, om.organization_id, om.role, om.status, om.joined_at,
               u.email, u.first_name, u.last_name,
               o.name as org_name
        FROM app.organization_members om
        LEFT JOIN app.users u ON u.id = om.user_id
        LEFT JOIN app.organizations o ON o.id = om.organization_id
        ORDER BY om.joined_at DESC 
        LIMIT 10
      `);
      
      console.log(`📊 Found ${orgMembers.rows.length} organization members:`);
      orgMembers.rows.forEach((member, index) => {
        console.log(`   ${index + 1}. ${member.email} (${member.first_name} ${member.last_name}) - ${member.role} in ${member.org_name} - ${member.joined_at}`);
      });
    } catch (error) {
      console.log('❌ Error querying organization members:', error.message);
    }
    
    // 5. Check users with OAuth accounts
    console.log('\n5️⃣ Checking users with OAuth accounts...');
    try {
      const usersWithOAuth = await pool.query(`
        SELECT u.id, u.email, u.first_name, u.last_name, u.avatar_url, u.onboarding_completed,
               json_agg(
                 CASE WHEN oa.provider IS NOT NULL 
                 THEN json_build_object('provider', oa.provider, 'linked_at', oa.linked_at, 'name_at_provider', oa.name_at_provider)
                 ELSE NULL END
               ) FILTER (WHERE oa.provider IS NOT NULL) as oauth_accounts
        FROM app.users u
        LEFT JOIN app.oauth_accounts oa ON oa.user_id = u.id
        WHERE u.deleted_at IS NULL
        GROUP BY u.id, u.email, u.first_name, u.last_name, u.avatar_url, u.onboarding_completed
        HAVING COUNT(oa.provider) > 0
        ORDER BY u.created_at DESC
        LIMIT 10
      `);
      
      console.log(`📊 Found ${usersWithOAuth.rows.length} users with OAuth accounts:`);
      usersWithOAuth.rows.forEach((user, index) => {
        console.log(`   ${index + 1}. ${user.email} (${user.first_name} ${user.last_name}) - OAuth: ${JSON.stringify(user.oauth_accounts)} - Onboarding: ${user.onboarding_completed}`);
      });
    } catch (error) {
      console.log('❌ Error querying users with OAuth:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Error checking OAuth database:', error);
  } finally {
    await pool.end();
  }
}

checkOAuthDatabase();
