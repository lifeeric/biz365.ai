const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkLatestOTP() {
  try {
    console.log('🔍 Checking Latest OTP...');
    
    const email = 'cmwork4ai@gmail.com';
    
    // Get the latest OTP for this email
    const otpResult = await pool.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = $1
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (otpResult.rows.length === 0) {
      console.log('❌ No OTP found for email:', email);
      return;
    }
    
    const otpRecord = otpResult.rows[0];
    console.log('📊 Latest OTP record:', {
      id: otpRecord.id,
      email: otpRecord.email,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at,
      createdAt: otpRecord.created_at,
      isExpired: new Date(otpRecord.expires_at) < new Date()
    });
    
    // Test with common codes
    const testCodes = ['123456', '000000', '111111', '999999', '123123'];
    
    console.log('\n🔍 Testing common OTP codes...');
    for (const testCode of testCodes) {
      try {
        // Get the OTP hash
        const hashResult = await pool.query(`
          SELECT otp_hash
          FROM app.otp_requests 
          WHERE id = $1
        `, [otpRecord.id]);
        
        if (hashResult.rows.length > 0) {
          const isValid = await bcrypt.compare(testCode, hashResult.rows[0].otp_hash);
          console.log(`Code ${testCode}: ${isValid ? '✅ MATCH' : '❌ No match'}`);
          
          if (isValid) {
            console.log(`🎉 Found the correct OTP code: ${testCode}`);
            break;
          }
        }
      } catch (error) {
        console.log(`Code ${testCode}: ❌ Error - ${error.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await pool.end();
  }
}

checkLatestOTP();
