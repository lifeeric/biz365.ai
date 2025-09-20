/**
 * Test OAuth error to identify the exact issue
 */

const { Pool } = require('pg');

async function testOAuthError() {
  console.log('🔍 Testing OAuth Error Issues...\n');
  
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
    ssl: false
  });
  
  try {
    // Test 1: Check if OAuth Error Service tables exist
    console.log('1️⃣ Checking OAuth Error Service tables...');
    
    try {
      const errorTableResult = await pool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'oauth_errors'
      `);
      
      if (errorTableResult.rows.length === 0) {
        console.log('❌ oauth_errors table does not exist');
        console.log('   This will cause the OAuth error logging to fail');
      } else {
        console.log('✅ oauth_errors table exists');
      }
    } catch (error) {
      console.log('❌ Error checking oauth_errors table:', error.message);
    }
    
    // Test 2: Check if required columns exist in users table
    console.log('\n2️⃣ Checking users table columns...');
    
    try {
      const columnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'users'
        AND column_name IN ('last_login_at', 'login_count', 'onboarding_completed')
        ORDER BY column_name
      `);
      
      console.log('📋 Required columns in users table:');
      columnsResult.rows.forEach(col => {
        console.log(`   ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
      
      const requiredColumns = ['last_login_at', 'login_count', 'onboarding_completed'];
      const existingColumns = columnsResult.rows.map(row => row.column_name);
      const missingColumns = requiredColumns.filter(col => !existingColumns.includes(col));
      
      if (missingColumns.length > 0) {
        console.log('❌ Missing columns:', missingColumns);
      } else {
        console.log('✅ All required columns exist');
      }
    } catch (error) {
      console.log('❌ Error checking users table columns:', error.message);
    }
    
    // Test 3: Check if organizations table has required columns
    console.log('\n3️⃣ Checking organizations table columns...');
    
    try {
      const orgColumnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'organizations'
        AND column_name IN ('slug', 'is_demo')
        ORDER BY column_name
      `);
      
      console.log('📋 Required columns in organizations table:');
      orgColumnsResult.rows.forEach(col => {
        console.log(`   ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
      
      const requiredOrgColumns = ['slug', 'is_demo'];
      const existingOrgColumns = orgColumnsResult.rows.map(row => row.column_name);
      const missingOrgColumns = requiredOrgColumns.filter(col => !existingOrgColumns.includes(col));
      
      if (missingOrgColumns.length > 0) {
        console.log('❌ Missing organization columns:', missingOrgColumns);
      } else {
        console.log('✅ All required organization columns exist');
      }
    } catch (error) {
      console.log('❌ Error checking organizations table columns:', error.message);
    }
    
    // Test 4: Check if oauth_accounts table has required columns
    console.log('\n4️⃣ Checking oauth_accounts table columns...');
    
    try {
      const oauthColumnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
        ORDER BY column_name
      `);
      
      console.log('📋 Columns in oauth_accounts table:');
      oauthColumnsResult.rows.forEach(col => {
        console.log(`   ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
    } catch (error) {
      console.log('❌ Error checking oauth_accounts table columns:', error.message);
    }
    
    // Test 5: Check if organization_members table exists
    console.log('\n5️⃣ Checking organization_members table...');
    
    try {
      const orgMembersResult = await pool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'organization_members'
      `);
      
      if (orgMembersResult.rows.length === 0) {
        console.log('❌ organization_members table does not exist');
      } else {
        console.log('✅ organization_members table exists');
      }
    } catch (error) {
      console.log('❌ Error checking organization_members table:', error.message);
    }
    
    await pool.end();
    
    console.log('\n🎉 OAuth error analysis completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    await pool.end();
  }
}

testOAuthError().catch(console.error);
