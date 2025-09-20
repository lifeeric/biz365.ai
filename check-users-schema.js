/**
 * Check users table schema
 */

const { Pool } = require('pg');

async function checkUsersSchema() {
  console.log('🔍 Checking Users Table Schema...');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    // Get table schema
    const schemaResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('📋 Users table schema:');
    schemaResult.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
    });
    
    // Check for admin user with correct columns
    const adminUser = await pool.query(`
      SELECT id, email, first_name, last_name, 
             email_verified_at, created_at, last_login_at,
             CASE WHEN password_hash IS NOT NULL THEN 'HAS_PASSWORD' ELSE 'NO_PASSWORD' END as password_status
      FROM app.users 
      WHERE email = 'admin@biz365.ai'
      LIMIT 1
    `);
    
    if (adminUser.rows.length > 0) {
      const user = adminUser.rows[0];
      console.log('\n✅ Admin user found:');
      console.log('  ID:', user.id);
      console.log('  Email:', user.email);
      console.log('  First Name:', user.first_name);
      console.log('  Last Name:', user.last_name);
      console.log('  Password status:', user.password_status);
      console.log('  Email verified:', !!user.email_verified_at);
      console.log('  Created:', user.created_at);
      console.log('  Last login:', user.last_login_at);
    } else {
      console.log('\n❌ Admin user not found');
      
      // Show all users
      const allUsers = await pool.query('SELECT email, first_name, last_name FROM app.users LIMIT 5');
      console.log('Available users:');
      allUsers.rows.forEach(user => {
        console.log('  -', user.email, user.first_name, user.last_name);
      });
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Schema check failed:', error.message);
    await pool.end();
  }
}

checkUsersSchema().catch(console.error);
