const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function testOTPVerification() {
  try {
    console.log('🔍 Testing OTP Verification...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '541333'; // The code from the image
    
    // 1. Get the latest OTP for this email
    console.log('\n1️⃣ Getting latest OTP for:', email);
    const otpResult = await pool.query(`
      SELECT id, email, purpose, otp_hash, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = $1 AND expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (otpResult.rows.length === 0) {
      console.log('❌ No valid OTP found for email:', email);
      return;
    }
    
    const otpRecord = otpResult.rows[0];
    console.log('✅ Found OTP record:', {
      id: otpRecord.id,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at,
      createdAt: otpRecord.created_at
    });
    
    // 2. Test bcrypt comparison
    console.log('\n2️⃣ Testing bcrypt comparison...');
    console.log('Testing code:', testCode);
    console.log('Stored hash:', otpRecord.otp_hash.substring(0, 20) + '...');
    
    const isValid = await bcrypt.compare(testCode, otpRecord.otp_hash);
    console.log('✅ Bcrypt comparison result:', isValid);
    
    if (!isValid) {
      console.log('❌ OTP code does not match stored hash');
      
      // Let's try to generate a new OTP and see what the hash looks like
      console.log('\n3️⃣ Generating test OTP hash...');
      const testHash = await bcrypt.hash(testCode, 10);
      console.log('Test hash for code', testCode, ':', testHash.substring(0, 20) + '...');
      
      // Test if the stored hash can be verified with the test code
      const testVerification = await bcrypt.compare(testCode, testHash);
      console.log('✅ Test verification result:', testVerification);
      
      return;
    }
    
    // 3. Get user data
    console.log('\n3️⃣ Getting user data...');
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name, mobile, country_code,
             email_verified_at, created_at
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [email]);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User not found for email:', email);
      return;
    }
    
    const user = userResult.rows[0];
    console.log('✅ User found:', {
      id: user.id,
      email: user.email,
      name: `${user.first_name} ${user.last_name}`,
      verified: user.email_verified_at
    });
    
    // 4. Test JWT generation
    console.log('\n4️⃣ Testing JWT generation...');
    const jwt = require('jsonwebtoken');
    const secret = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
    
    const payload = {
      userId: user.id.toString(),
      email: user.email,
      firstName: user.first_name || 'User',
      orgId: user.id, // Use user.id as orgId
      role: 'user'
    };
    
    console.log('JWT payload:', payload);
    console.log('JWT secret length:', secret.length);
    
    const token = jwt.sign(payload, secret, { expiresIn: '7d' });
    console.log('✅ JWT token generated successfully');
    console.log('Token length:', token.length);
    
    // 5. Test JWT verification
    console.log('\n5️⃣ Testing JWT verification...');
    const decoded = jwt.verify(token, secret);
    console.log('✅ JWT verification successful');
    console.log('Decoded payload:', decoded);
    
    console.log('\n✅ All tests passed! OTP verification should work.');
    
  } catch (error) {
    console.error('❌ Test error:', error);
  } finally {
    await pool.end();
  }
}

testOTPVerification();
