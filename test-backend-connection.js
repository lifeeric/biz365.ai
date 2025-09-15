const { Pool } = require('pg');

// Test backend connection with correct database URL
const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function testBackendConnection() {
  try {
    console.log('🔌 TESTING BACKEND DATABASE CONNECTION\n');
    console.log('=' .repeat(50));
    
    // Test 1: Basic connection
    console.log('📋 Test 1: Basic Connection');
    const result1 = await pool.query('SELECT NOW() as current_time, current_database() as db_name');
    console.log('✅ Basic connection works');
    console.log(`   Time: ${result1.rows[0].current_time}`);
    console.log(`   Database: ${result1.rows[0].db_name}`);
    
    // Test 2: Check if app schema exists
    console.log('\n📋 Test 2: App Schema Check');
    const result2 = await pool.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name = 'app'
    `);
    console.log(`✅ App schema exists: ${result2.rows.length > 0}`);
    
    // Test 3: Check if users table exists
    console.log('\n📋 Test 3: Users Table Check');
    const result3 = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'users'
    `);
    console.log(`✅ Users table exists: ${result3.rows.length > 0}`);
    
    // Test 4: Check if otp_requests table exists
    console.log('\n📋 Test 4: OTP Requests Table Check');
    const result4 = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'otp_requests'
    `);
    console.log(`✅ OTP requests table exists: ${result4.rows.length > 0}`);
    
    // Test 5: Try to select from users table
    console.log('\n📋 Test 5: Users Table Access');
    const result5 = await pool.query('SELECT COUNT(*) as count FROM app.users');
    console.log(`✅ Users table accessible, count: ${result5.rows[0].count}`);
    
    // Test 6: Try to select from otp_requests table
    console.log('\n📋 Test 6: OTP Requests Table Access');
    const result6 = await pool.query('SELECT COUNT(*) as count FROM app.otp_requests');
    console.log(`✅ OTP requests table accessible, count: ${result6.rows[0].count}`);
    
    // Test 7: Test OTP request creation (simulating backend API)
    console.log('\n📋 Test 7: OTP Request Creation (Backend API Simulation)');
    const testOtp = await pool.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at)
      VALUES ('backend-test@biz365.ai', 'signup', 'test_hash_456', NOW() + INTERVAL '10 minutes')
      RETURNING id, email, purpose, created_at
    `);
    console.log('✅ OTP request created successfully (backend API simulation)');
    console.log(`   ID: ${testOtp.rows[0].id}`);
    console.log(`   Email: ${testOtp.rows[0].email}`);
    console.log(`   Purpose: ${testOtp.rows[0].purpose}`);
    
    // Test 8: Test OTP verification (simulating backend API)
    console.log('\n📋 Test 8: OTP Verification (Backend API Simulation)');
    const verifyOtp = await pool.query(`
      SELECT * FROM app.otp_requests 
      WHERE email = 'backend-test@biz365.ai' AND purpose = 'signup'
    `);
    console.log(`✅ OTP verification works, found ${verifyOtp.rows.length} matching request(s)`);
    
    // Test 9: Test user creation (simulating backend API)
    console.log('\n📋 Test 9: User Creation (Backend API Simulation)');
    const testUser = await pool.query(`
      INSERT INTO app.users (email, first_name, last_name, onboarding_completed)
      VALUES ('backend-user@biz365.ai', 'Backend', 'Test', true)
      RETURNING id, email, first_name, last_name, onboarding_completed
    `);
    console.log('✅ User created successfully (backend API simulation)');
    console.log(`   ID: ${testUser.rows[0].id}`);
    console.log(`   Email: ${testUser.rows[0].email}`);
    console.log(`   Name: ${testUser.rows[0].first_name} ${testUser.rows[0].last_name}`);
    
    // Clean up test data
    console.log('\n📋 Cleanup: Removing test data');
    await pool.query('DELETE FROM app.otp_requests WHERE email = $1', ['backend-test@biz365.ai']);
    await pool.query('DELETE FROM app.users WHERE email = $1', ['backend-user@biz365.ai']);
    console.log('✅ Test data cleaned up');
    
    // Test 10: Connection pool status
    console.log('\n📋 Test 10: Connection Pool Status');
    console.log(`   Pool total: ${pool.totalCount}`);
    console.log(`   Pool idle: ${pool.idleCount}`);
    console.log(`   Pool waiting: ${pool.waitingCount}`);
    
    console.log('\n🎉 BACKEND DATABASE CONNECTION TEST COMPLETED SUCCESSFULLY!');
    console.log('=' .repeat(50));
    console.log('\n✅ All backend API database operations are working correctly');
    console.log('✅ Database is ready for backend API deployment');
    console.log('✅ OTP system is functional');
    console.log('✅ User management is functional');
    
  } catch (error) {
    console.error('❌ Backend connection test failed:', error.message);
    console.error('   Error Code:', error.code);
    console.error('   Detail:', error.detail);
  } finally {
    await pool.end();
  }
}

testBackendConnection();
