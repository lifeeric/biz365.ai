const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function comprehensiveDBCheck() {
  try {
    console.log('🔍 Comprehensive Database Check...');
    
    // 1. Check all tables exist
    console.log('\n1️⃣ Checking Database Tables...');
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      ORDER BY table_name
    `);
    
    console.log('📊 Available tables in app schema:');
    tablesResult.rows.forEach((table, index) => {
      console.log(`   ${index + 1}. ${table.table_name}`);
    });
    
    // 2. Check users table structure
    console.log('\n2️⃣ Checking Users Table Structure...');
    const usersColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('📊 Users table columns:');
    usersColumns.rows.forEach((col, index) => {
      console.log(`   ${index + 1}. ${col.column_name} (${col.data_type}) - ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 3. Check otp_requests table structure
    console.log('\n3️⃣ Checking OTP Requests Table Structure...');
    const otpColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'otp_requests'
      ORDER BY ordinal_position
    `);
    
    console.log('📊 OTP requests table columns:');
    otpColumns.rows.forEach((col, index) => {
      console.log(`   ${index + 1}. ${col.column_name} (${col.data_type}) - ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 4. Check organizations table
    console.log('\n4️⃣ Checking Organizations Table...');
    const orgColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'organizations'
      ORDER BY ordinal_position
    `);
    
    console.log('📊 Organizations table columns:');
    orgColumns.rows.forEach((col, index) => {
      console.log(`   ${index + 1}. ${col.column_name} (${col.data_type}) - ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 5. Check organization_members table
    console.log('\n5️⃣ Checking Organization Members Table...');
    const orgMembersColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'organization_members'
      ORDER BY ordinal_position
    `);
    
    console.log('📊 Organization members table columns:');
    orgMembersColumns.rows.forEach((col, index) => {
      console.log(`   ${index + 1}. ${col.column_name} (${col.data_type}) - ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 6. Check oauth_accounts table
    console.log('\n6️⃣ Checking OAuth Accounts Table...');
    const oauthColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
      ORDER BY ordinal_position
    `);
    
    console.log('📊 OAuth accounts table columns:');
    oauthColumns.rows.forEach((col, index) => {
      console.log(`   ${index + 1}. ${col.column_name} (${col.data_type}) - ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 7. Check current OTP requests
    console.log('\n7️⃣ Checking Current OTP Requests...');
    const otpRequests = await pool.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    console.log(`📊 Found ${otpRequests.rows.length} active OTP requests:`);
    otpRequests.rows.forEach((otp, index) => {
      console.log(`   ${index + 1}. ${otp.email} - ${otp.purpose} - Expires: ${otp.expires_at}`);
    });
    
    // 8. Check users count
    console.log('\n8️⃣ Checking Users Count...');
    const usersCount = await pool.query(`
      SELECT COUNT(*) as total_users,
             COUNT(CASE WHEN email_verified_at IS NOT NULL THEN 1 END) as verified_users,
             COUNT(CASE WHEN deleted_at IS NULL THEN 1 END) as active_users
      FROM app.users
    `);
    
    console.log('📊 Users statistics:');
    console.log(`   Total users: ${usersCount.rows[0].total_users}`);
    console.log(`   Verified users: ${usersCount.rows[0].verified_users}`);
    console.log(`   Active users: ${usersCount.rows[0].active_users}`);
    
    // 9. Check organizations count
    console.log('\n9️⃣ Checking Organizations Count...');
    const orgsCount = await pool.query(`
      SELECT COUNT(*) as total_orgs,
             COUNT(CASE WHEN is_demo = true THEN 1 END) as demo_orgs,
             COUNT(CASE WHEN is_demo = false THEN 1 END) as real_orgs
      FROM app.organizations
    `);
    
    console.log('📊 Organizations statistics:');
    console.log(`   Total organizations: ${orgsCount.rows[0].total_orgs}`);
    console.log(`   Demo organizations: ${orgsCount.rows[0].demo_orgs}`);
    console.log(`   Real organizations: ${orgsCount.rows[0].real_orgs}`);
    
    // 10. Check OAuth accounts
    console.log('\n🔟 Checking OAuth Accounts...');
    const oauthAccounts = await pool.query(`
      SELECT provider, COUNT(*) as count
      FROM app.oauth_accounts
      GROUP BY provider
    `);
    
    console.log('📊 OAuth accounts by provider:');
    oauthAccounts.rows.forEach((account, index) => {
      console.log(`   ${index + 1}. ${account.provider}: ${account.count} accounts`);
    });
    
  } catch (error) {
    console.error('❌ Database check error:', error);
  } finally {
    await pool.end();
  }
}

comprehensiveDBCheck();
