const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const fetch = require('node-fetch');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

const API_BASE = 'https://api.biz365.ai';

async function createFreshOTPAndTest() {
  try {
    console.log('🔍 Creating Fresh OTP and Testing...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '123456';
    
    // 1. Clean up old OTPs
    console.log('\n1️⃣ Cleaning up old OTPs...');
    await pool.query(`
      DELETE FROM app.otp_requests 
      WHERE email = $1
    `, [email]);
    console.log('✅ Old OTPs deleted');
    
    // 2. Create fresh OTP
    console.log('\n2️⃣ Creating fresh OTP...');
    const otpHash = await bcrypt.hash(testCode, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    
    const insertResult = await pool.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id, email, purpose, expires_at
    `, [email, 'login', otpHash, expiresAt]);
    
    console.log('✅ Fresh OTP created:', insertResult.rows[0]);
    
    // 3. Test OTP verification via API
    console.log('\n3️⃣ Testing OTP verification via API...');
    try {
      const otpVerifyResponse = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email,
          code: testCode,
          purpose: 'login'
        })
      });
      const otpVerifyData = await otpVerifyResponse.json();
      console.log(`OTP Verify Status: ${otpVerifyResponse.status}`);
      console.log(`OTP Verify Response:`, JSON.stringify(otpVerifyData, null, 2));
      
      if (otpVerifyResponse.status === 200) {
        console.log('🎉 OTP verification successful!');
        console.log('User authenticated:', otpVerifyData.user ? 'Yes' : 'No');
        console.log('Token generated:', otpVerifyData.token ? 'Yes' : 'No');
      } else {
        console.log('❌ OTP verification failed');
      }
    } catch (error) {
      console.log('❌ OTP verification API call failed:', error.message);
    }
    
    // 4. Test with wrong code
    console.log('\n4️⃣ Testing with wrong OTP code...');
    try {
      const otpVerifyResponse = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email,
          code: '999999',
          purpose: 'login'
        })
      });
      const otpVerifyData = await otpVerifyResponse.json();
      console.log(`Wrong Code Status: ${otpVerifyResponse.status}`);
      console.log(`Wrong Code Response:`, otpVerifyData);
    } catch (error) {
      console.log('❌ Wrong code test failed:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await pool.end();
  }
}

createFreshOTPAndTest();
