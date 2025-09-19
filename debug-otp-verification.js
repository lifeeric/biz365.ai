const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function debugOTPVerification() {
  try {
    console.log('🔍 Debugging OTP Verification Process...');
    
    // 1. Check OTP requests table
    console.log('\n1️⃣ Checking OTP requests...');
    const otpRequests = await pool.query(`
      SELECT id, email, purpose, otp_hash, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = 'cmwork4ai@gmail.com'
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    console.log(`📊 Found ${otpRequests.rows.length} OTP requests for cmwork4ai@gmail.com:`);
    otpRequests.rows.forEach((otp, index) => {
      console.log(`   ${index + 1}. ID: ${otp.id}, Purpose: ${otp.purpose}, Expires: ${otp.expires_at}, Created: ${otp.created_at}`);
    });
    
    // 2. Check users table
    console.log('\n2️⃣ Checking users table...');
    const users = await pool.query(`
      SELECT id, email, first_name, last_name, email_verified_at, created_at
      FROM app.users 
      WHERE email = 'cmwork4ai@gmail.com'
    `);
    
    console.log(`📊 Found ${users.rows.length} users with email cmwork4ai@gmail.com:`);
    users.rows.forEach((user, index) => {
      console.log(`   ${index + 1}. ID: ${user.id}, Name: ${user.first_name} ${user.last_name}, Verified: ${user.email_verified_at}`);
    });
    
    // 3. Check if there are any recent OTP requests that are still valid
    console.log('\n3️⃣ Checking for valid OTP requests...');
    const validOtps = await pool.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = 'cmwork4ai@gmail.com' 
        AND expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 3
    `);
    
    console.log(`📊 Found ${validOtps.rows.length} valid OTP requests:`);
    validOtps.rows.forEach((otp, index) => {
      console.log(`   ${index + 1}. ID: ${otp.id}, Purpose: ${otp.purpose}, Expires: ${otp.expires_at}`);
    });
    
    // 4. Test bcrypt functionality
    console.log('\n4️⃣ Testing bcrypt functionality...');
    const bcrypt = require('bcrypt');
    
    // Test with a simple password
    const testPassword = '123456';
    const testHash = await bcrypt.hash(testPassword, 10);
    const testResult = await bcrypt.compare(testPassword, testHash);
    console.log(`✅ Bcrypt test: ${testResult ? 'PASS' : 'FAIL'}`);
    
    // 5. Check JWT secret
    console.log('\n5️⃣ Checking JWT configuration...');
    console.log('JWT_SECRET set:', !!process.env.JWT_SECRET);
    console.log('JWT_SECRET length:', process.env.JWT_SECRET ? process.env.JWT_SECRET.length : 0);
    
    // 6. Test JWT generation
    console.log('\n6️⃣ Testing JWT generation...');
    try {
      const jwt = require('jsonwebtoken');
      const testPayload = {
        userId: 'test-user-id',
        email: 'test@example.com',
        firstName: 'Test',
        orgId: 'test-org-id',
        role: 'user'
      };
      
      const secret = process.env.JWT_SECRET || 'fallback-secret';
      const token = jwt.sign(testPayload, secret, { expiresIn: '7d' });
      console.log('✅ JWT generation test: PASS');
      console.log('Token length:', token.length);
    } catch (jwtError) {
      console.log('❌ JWT generation test: FAIL');
      console.log('Error:', jwtError.message);
    }
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  } finally {
    await pool.end();
  }
}

debugOTPVerification();
