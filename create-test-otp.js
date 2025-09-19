const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function createTestOTP() {
  try {
    console.log('🔍 Creating Test OTP...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '123456'; // Simple test code
    
    // 1. Generate OTP hash
    console.log('\n1️⃣ Generating OTP hash...');
    const otpHash = await bcrypt.hash(testCode, 10);
    console.log('OTP Code:', testCode);
    console.log('OTP Hash:', otpHash);
    
    // 2. Delete any existing OTPs for this email
    console.log('\n2️⃣ Cleaning up existing OTPs...');
    await pool.query(`
      DELETE FROM app.otp_requests 
      WHERE email = $1
    `, [email]);
    console.log('✅ Existing OTPs deleted');
    
    // 3. Insert new OTP
    console.log('\n3️⃣ Inserting new OTP...');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now
    
    const insertResult = await pool.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id, email, purpose, expires_at, created_at
    `, [email, 'login', otpHash, expiresAt]);
    
    const otpRecord = insertResult.rows[0];
    console.log('✅ OTP created:', {
      id: otpRecord.id,
      email: otpRecord.email,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at
    });
    
    // 4. Test verification
    console.log('\n4️⃣ Testing verification...');
    const verificationResult = await pool.query(`
      SELECT id, email, purpose, otp_hash, expires_at
      FROM app.otp_requests 
      WHERE email = $1 AND expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (verificationResult.rows.length > 0) {
      const storedOtp = verificationResult.rows[0];
      const isValid = await bcrypt.compare(testCode, storedOtp.otp_hash);
      console.log('✅ Verification test result:', isValid);
      
      if (isValid) {
        console.log('\n🎉 SUCCESS! OTP verification should work with code:', testCode);
        console.log('You can now test the OTP verification with this code.');
      } else {
        console.log('❌ Verification failed - there might be an issue with the hash storage');
      }
    }
    
  } catch (error) {
    console.error('❌ Error creating test OTP:', error);
  } finally {
    await pool.end();
  }
}

createTestOTP();
