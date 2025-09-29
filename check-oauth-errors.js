const { Pool } = require('pg');

async function checkOAuthErrors() {
  console.log('🔍 Checking OAuth errors and Google ID handling...\n');
  
  const pool = new Pool({
    user: 'biz365_user',
    host: '89.117.75.191', 
    database: 'postgres',
    password: 'asdfghjkl',
    port: 5432
  });
  
  try {
    const client = await pool.connect();
    
    // Check recent OAuth errors
    console.log('📋 Recent OAuth Errors:');
    const oauthErrors = await client.query(`
      SELECT 
        correlation_id,
        error_timestamp,
        error_type,
        error_message,
        request_path,
        ip_address,
        additional_data
      FROM app.oauth_errors 
      ORDER BY error_timestamp DESC 
      LIMIT 10
    `);
    
    if (oauthErrors.rows.length === 0) {
      console.log('✅ No OAuth errors found in database');
    } else {
      console.log(`❌ Found ${oauthErrors.rows.length} OAuth errors:`);
      oauthErrors.rows.forEach((error, index) => {
        console.log(`\n${index + 1}. ${error.error_type}: ${error.error_message}`);
        console.log(`   Timestamp: ${error.error_timestamp}`);
        console.log(`   Path: ${error.request_path}`);
        console.log(`   IP: ${error.ip_address}`);
        if (error.additional_data) {
          console.log(`   Data: ${error.additional_data}`);
        }
      });
    }
    
    // Check users with Google IDs
    console.log('\n🔍 Users with Google IDs:');
    const googleUsers = await client.query(`
      SELECT 
        id,
        email,
        first_name,
        last_name,
        google_id,
        is_active,
        role,
        created_at,
        updated_at
      FROM app.users 
      WHERE google_id IS NOT NULL
      ORDER BY created_at DESC
      LIMIT 10
    `);
    
    if (googleUsers.rows.length === 0) {
      console.log('❌ No users with Google IDs found');
    } else {
      console.log(`✅ Found ${googleUsers.rows.length} users with Google IDs:`);
      googleUsers.rows.forEach((user, index) => {
        console.log(`\n${index + 1}. ${user.email}`);
        console.log(`   Name: ${user.first_name} ${user.last_name}`);
        console.log(`   Google ID: ${user.google_id}`);
        console.log(`   Active: ${user.is_active}`);
        console.log(`   Role: ${user.role}`);
        console.log(`   Created: ${user.created_at}`);
      });
    }
    
    // Check total users
    console.log('\n📊 User Statistics:');
    const totalUsers = await client.query('SELECT COUNT(*) as count FROM app.users');
    const activeUsers = await client.query('SELECT COUNT(*) as count FROM app.users WHERE is_active = true');
    const googleUsersCount = await client.query('SELECT COUNT(*) as count FROM app.users WHERE google_id IS NOT NULL');
    
    console.log(`Total Users: ${totalUsers.rows[0].count}`);
    console.log(`Active Users: ${activeUsers.rows[0].count}`);
    console.log(`Users with Google IDs: ${googleUsersCount.rows[0].count}`);
    
    // Check recent user creation
    console.log('\n🕒 Recent User Activity:');
    const recentUsers = await client.query(`
      SELECT 
        email,
        first_name,
        last_name,
        google_id,
        is_active,
        created_at
      FROM app.users 
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    recentUsers.rows.forEach((user, index) => {
      console.log(`${index + 1}. ${user.email} (${user.created_at}) - Google ID: ${user.google_id || 'None'}`);
    });
    
    client.release();
    
  } catch (error) {
    console.error('❌ Error checking OAuth data:', error.message);
  } finally {
    await pool.end();
  }
}

checkOAuthErrors().catch(console.error);
