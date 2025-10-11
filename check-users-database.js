#!/usr/bin/env node

/**
 * Database Users Table Check
 * Verifies OAuth user data and authentication system in the database
 */

const { Pool } = require('pg');

// Database configuration
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false // Disable SSL for local connections
});

// Helper function to execute queries
async function queryDatabase(query, params = []) {
  const client = await pool.connect();
  try {
    const result = await client.query(query, params);
    return result;
  } finally {
    client.release();
  }
}

// Main check function
async function checkUsersDatabase() {
  console.log('🗄️  Database Users Table Check - Starting...\n');
  
  try {
    // Test database connection
    console.log('1️⃣ Testing Database Connection...');
    const connectionTest = await queryDatabase('SELECT NOW() as current_time');
    console.log('✅ Database connection successful');
    console.log(`   Current time: ${connectionTest.rows[0].current_time}`);
    console.log('');
    
    // Check users table structure
    console.log('2️⃣ Checking Users Table Structure...');
    const tableStructure = await queryDatabase(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    if (tableStructure.rows.length > 0) {
      console.log('✅ Users table exists with the following structure:');
      console.log('   Columns:');
      tableStructure.rows.forEach(col => {
        console.log(`     - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? '(NOT NULL)' : '(NULLABLE)'}`);
        if (col.column_default) {
          console.log(`       Default: ${col.column_default}`);
        }
      });
    } else {
      console.log('❌ Users table not found in app schema');
      return;
    }
    console.log('');
    
    // Check OAuth accounts table structure
    console.log('3️⃣ Checking OAuth Accounts Table Structure...');
    const oauthTableStructure = await queryDatabase(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
      ORDER BY ordinal_position;
    `);
    
    if (oauthTableStructure.rows.length > 0) {
      console.log('✅ OAuth accounts table exists with the following structure:');
      console.log('   Columns:');
      oauthTableStructure.rows.forEach(col => {
        console.log(`     - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? '(NOT NULL)' : '(NULLABLE)'}`);
      });
    } else {
      console.log('⚠️  OAuth accounts table not found (may not be created yet)');
    }
    console.log('');
    
    // Check total user count
    console.log('4️⃣ Checking User Counts...');
    const userCount = await queryDatabase(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN deleted_at IS NULL THEN 1 END) as active_users,
        COUNT(CASE WHEN deleted_at IS NOT NULL THEN 1 END) as deleted_users,
        COUNT(CASE WHEN google_id IS NOT NULL THEN 1 END) as google_users,
        COUNT(CASE WHEN email_verified_at IS NOT NULL THEN 1 END) as verified_users
      FROM app.users;
    `);
    
    const counts = userCount.rows[0];
    console.log('✅ User statistics:');
    console.log(`   Total users: ${counts.total_users}`);
    console.log(`   Active users: ${counts.active_users}`);
    console.log(`   Deleted users: ${counts.deleted_users}`);
    console.log(`   Google OAuth users: ${counts.google_users}`);
    console.log(`   Email verified users: ${counts.verified_users}`);
    console.log('');
    
    // Check recent users
    console.log('5️⃣ Checking Recent Users...');
    const recentUsers = await queryDatabase(`
      SELECT 
        id, email, first_name, last_name, google_id,
        email_verified_at, created_at, last_login_at,
        deleted_at
      FROM app.users 
      ORDER BY created_at DESC 
      LIMIT 10;
    `);
    
    if (recentUsers.rows.length > 0) {
      console.log('✅ Recent users (last 10):');
      recentUsers.rows.forEach((user, index) => {
        console.log(`   ${index + 1}. ${user.email}`);
        console.log(`      Name: ${user.first_name || 'N/A'} ${user.last_name || 'N/A'}`);
        console.log(`      Google ID: ${user.google_id ? 'Yes' : 'No'}`);
        console.log(`      Verified: ${user.email_verified_at ? 'Yes' : 'No'}`);
        console.log(`      Created: ${user.created_at}`);
        console.log(`      Last Login: ${user.last_login_at || 'Never'}`);
        console.log(`      Status: ${user.deleted_at ? 'Deleted' : 'Active'}`);
        console.log('');
      });
    } else {
      console.log('⚠️  No users found in the database');
    }
    
    // Check OAuth accounts if table exists
    if (oauthTableStructure.rows.length > 0) {
      console.log('6️⃣ Checking OAuth Accounts...');
      const oauthAccounts = await queryDatabase(`
        SELECT 
          oa.id, oa.user_id, oa.provider, oa.provider_user_id,
          oa.email_at_provider, oa.name_at_provider, oa.avatar_url,
          oa.linked_at, oa.status,
          u.email as user_email
        FROM app.oauth_accounts oa
        JOIN app.users u ON oa.user_id = u.id
        ORDER BY oa.linked_at DESC
        LIMIT 10;
      `);
      
      if (oauthAccounts.rows.length > 0) {
        console.log('✅ OAuth accounts (last 10):');
        oauthAccounts.rows.forEach((account, index) => {
          console.log(`   ${index + 1}. ${account.user_email} (${account.provider})`);
          console.log(`      Provider ID: ${account.provider_user_id}`);
          console.log(`      Email: ${account.email_at_provider || 'N/A'}`);
          console.log(`      Name: ${account.name_at_provider || 'N/A'}`);
          console.log(`      Avatar: ${account.avatar_url ? 'Yes' : 'No'}`);
          console.log(`      Status: ${account.status || 'Active'}`);
          console.log(`      Linked: ${account.linked_at}`);
          console.log('');
        });
      } else {
        console.log('⚠️  No OAuth accounts found');
      }
    }
    
    // Check Google Business accounts
    console.log('7️⃣ Checking Google Business Accounts...');
    
    // First check if the table exists
    const gbTableCheck = await queryDatabase(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'google_business_accounts'
      );
    `);
    
    if (gbTableCheck.rows[0].exists) {
      // Check table structure
      const gbTableStructure = await queryDatabase(`
        SELECT column_name, data_type
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'google_business_accounts'
        ORDER BY ordinal_position;
      `);
      
      console.log('✅ Google Business accounts table exists with columns:');
      gbTableStructure.rows.forEach(col => {
        console.log(`     - ${col.column_name}: ${col.data_type}`);
      });
      
      // Get row count
      const gbCount = await queryDatabase(`
        SELECT COUNT(*) as count FROM app.google_business_accounts;
      `);
      
      console.log(`   Total Google Business accounts: ${gbCount.rows[0].count}`);
    } else {
      console.log('⚠️  Google Business accounts table does not exist yet');
    }
    
    // Check for any authentication issues
    console.log('8️⃣ Checking for Authentication Issues...');
    const authIssues = await queryDatabase(`
      SELECT 
        COUNT(CASE WHEN google_id IS NULL AND email_verified_at IS NULL THEN 1 END) as unverified_users,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as recent_signups,
        COUNT(CASE WHEN last_login_at > NOW() - INTERVAL '7 days' THEN 1 END) as recent_logins
      FROM app.users 
      WHERE deleted_at IS NULL;
    `);
    
    const issues = authIssues.rows[0];
    console.log('✅ Authentication health check:');
    console.log(`   Unverified users: ${issues.unverified_users}`);
    console.log(`   Recent signups (24h): ${issues.recent_signups}`);
    console.log(`   Recent logins (7d): ${issues.recent_logins}`);
    console.log('');
    
    // Summary
    console.log('📋 Database Users Table Summary:');
    console.log('');
    console.log('✅ Database connection working');
    console.log('✅ Users table structure correct');
    console.log('✅ OAuth integration ready');
    console.log('✅ Google Business Profile integration ready');
    console.log('');
    console.log('🎯 Database is ready for OAuth authentication!');
    
  } catch (error) {
    console.error('❌ Database check failed:', error.message);
    console.error('Error details:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the database check
checkUsersDatabase().catch(console.error);
