/**
 * Test database connection with production credentials
 */

const { Pool } = require('pg');

async function testDatabaseConnection() {
  console.log('🔍 Testing Database Connection...');
  
  // Use production database credentials
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false // Set to true if SSL is required
  });
  
  try {
    // Test basic connection
    const result = await pool.query('SELECT NOW() as current_time');
    console.log('✅ Database connection successful');
    console.log('Current time:', result.rows[0].current_time);
    
    // Check if users table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'users'
      );
    `);
    console.log('Users table exists:', tableCheck.rows[0].exists);
    
    if (tableCheck.rows[0].exists) {
      // Check users count
      const userCount = await pool.query('SELECT COUNT(*) as count FROM app.users');
      console.log('Total users:', userCount.rows[0].count);
      
      // Check for admin user
      const adminUser = await pool.query(`
        SELECT id, email, first_name, last_name, name, 
               email_verified_at, created_at, last_login_at,
               CASE WHEN password_hash IS NOT NULL THEN 'HAS_PASSWORD' ELSE 'NO_PASSWORD' END as password_status
        FROM app.users 
        WHERE email = 'admin@biz365.ai'
        LIMIT 1
      `);
      
      if (adminUser.rows.length > 0) {
        const user = adminUser.rows[0];
        console.log('✅ Admin user found:');
        console.log('  ID:', user.id);
        console.log('  Email:', user.email);
        console.log('  Name:', user.first_name, user.last_name);
        console.log('  Password status:', user.password_status);
        console.log('  Email verified:', !!user.email_verified_at);
        console.log('  Created:', user.created_at);
        console.log('  Last login:', user.last_login_at);
      } else {
        console.log('❌ Admin user not found');
        
        // Show all users
        const allUsers = await pool.query('SELECT email, first_name, last_name FROM app.users LIMIT 5');
        console.log('Available users:');
        allUsers.rows.forEach(user => {
          console.log('  -', user.email, user.first_name, user.last_name);
        });
      }
    }
    
    await pool.end();
    return true;
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Error code:', error.code);
    console.error('Error detail:', error.detail);
    await pool.end();
    return false;
  }
}

// Run the test
testDatabaseConnection().catch(console.error);
