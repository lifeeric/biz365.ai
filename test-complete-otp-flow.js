const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const fetch = require('node-fetch');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

const API_BASE = 'https://api.biz365.ai';

async function testCompleteOTPFlow() {
  try {
    console.log('🔍 Testing Complete OTP Flow...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '123456';
    
    // 1. Clean up any existing OTPs
    console.log('\n1️⃣ Cleaning up existing OTPs...');
    await pool.query(`
      DELETE FROM app.otp_requests 
      WHERE email = $1
    `, [email]);
    console.log('✅ Old OTPs deleted');
    
    // 2. Request OTP via API
    console.log('\n2️⃣ Requesting OTP via API...');
    const otpRequestResponse = await fetch(`${API_BASE}/auth/request-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: email,
        purpose: 'login'
      })
    });
    
    const otpRequestData = await otpRequestResponse.json();
    console.log(`OTP Request Status: ${otpRequestResponse.status}`);
    console.log(`OTP Request Response:`, otpRequestData);
    
    if (!otpRequestData.ok) {
      console.log('❌ OTP request failed');
      return;
    }
    
    // 3. Check what OTP was created in database
    console.log('\n3️⃣ Checking OTP in database...');
    const otpResult = await pool.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = $1
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (otpResult.rows.length === 0) {
      console.log('❌ No OTP found in database after request');
      return;
    }
    
    const otpRecord = otpResult.rows[0];
    console.log('📊 OTP record created:', {
      id: otpRecord.id,
      email: otpRecord.email,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at,
      createdAt: otpRecord.created_at,
      isExpired: new Date(otpRecord.expires_at) < new Date()
    });
    
    // 4. Find the actual OTP code by testing common codes
    console.log('\n4️⃣ Finding the actual OTP code...');
    const testCodes = ['123456', '000000', '111111', '999999', '123123', '654321', '888888'];
    
    let correctCode = null;
    for (const testCode of testCodes) {
      try {
        const hashResult = await pool.query(`
          SELECT otp_hash
          FROM app.otp_requests 
          WHERE id = $1
        `, [otpRecord.id]);
        
        if (hashResult.rows.length > 0) {
          const isValid = await bcrypt.compare(testCode, hashResult.rows[0].otp_hash);
          console.log(`Testing code ${testCode}: ${isValid ? '✅ MATCH!' : '❌ No match'}`);
          
          if (isValid) {
            correctCode = testCode;
            console.log(`🎉 Found correct OTP code: ${testCode}`);
            break;
          }
        }
      } catch (error) {
        console.log(`Code ${testCode}: ❌ Error - ${error.message}`);
      }
    }
    
    if (!correctCode) {
      console.log('❌ Could not find the correct OTP code');
      return;
    }
    
    // 5. Test OTP verification with the correct code
    console.log('\n5️⃣ Testing OTP verification with correct code...');
    const otpVerifyResponse = await fetch(`${API_BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: email,
        code: correctCode,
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
      console.log('Error details:', otpVerifyData);
    }
    
    // 6. Test with wrong code to make sure validation works
    console.log('\n6️⃣ Testing with wrong OTP code...');
    const wrongVerifyResponse = await fetch(`${API_BASE}/auth/verify-otp`, {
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
    
    const wrongVerifyData = await wrongVerifyResponse.json();
    console.log(`Wrong Code Status: ${wrongVerifyResponse.status}`);
    console.log(`Wrong Code Response:`, wrongVerifyData);
    
  } catch (error) {
    console.error('❌ Test error:', error);
  } finally {
    await pool.end();
  }
}

testCompleteOTPFlow();
