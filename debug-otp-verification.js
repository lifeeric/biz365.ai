const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const fetch = require('node-fetch');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

const API_BASE = 'https://api.biz365.ai';

async function debugOTPVerification() {
  try {
    console.log('🔍 Debugging OTP Verification Issue...');
    
    const email = 'cmwork4ai@gmail.com';
    
    // 1. Check current OTP in database
    console.log('\n1️⃣ Checking current OTP in database...');
    const otpResult = await pool.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = $1
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (otpResult.rows.length === 0) {
      console.log('❌ No OTP found in database');
      return;
    }
    
    const otpRecord = otpResult.rows[0];
    console.log('📊 Current OTP record:', {
      id: otpRecord.id,
      email: otpRecord.email,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at,
      createdAt: otpRecord.created_at,
      isExpired: new Date(otpRecord.expires_at) < new Date()
    });
    
    // 2. Get the actual OTP hash
    console.log('\n2️⃣ Getting OTP hash...');
    const hashResult = await pool.query(`
      SELECT otp_hash
      FROM app.otp_requests 
      WHERE id = $1
    `, [otpRecord.id]);
    
    const otpHash = hashResult.rows[0].otp_hash;
    console.log('📊 OTP hash:', otpHash.substring(0, 20) + '...');
    
    // 3. Test with the OTP that was actually sent (we need to find it)
    console.log('\n3️⃣ Testing OTP verification with API...');
    
    // First, let's try to get a fresh OTP
    console.log('Requesting fresh OTP...');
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
    console.log('OTP Request Response:', otpRequestData);
    
    if (otpRequestData.ok) {
      // Get the new OTP record
      const newOtpResult = await pool.query(`
        SELECT id, email, purpose, expires_at, created_at
        FROM app.otp_requests 
        WHERE email = $1
        ORDER BY created_at DESC 
        LIMIT 1
      `, [email]);
      
      if (newOtpResult.rows.length > 0) {
        const newOtpRecord = newOtpResult.rows[0];
        console.log('📊 New OTP record:', {
          id: newOtpRecord.id,
          expiresAt: newOtpRecord.expires_at,
          isExpired: new Date(newOtpRecord.expires_at) < new Date()
        });
        
        // Now we need to find the actual OTP code that was generated
        // Since we can't decrypt the hash, let's test with common codes
        const testCodes = ['123456', '000000', '111111', '999999', '123123', '654321'];
        
        console.log('\n4️⃣ Testing with common OTP codes...');
        for (const testCode of testCodes) {
          try {
            const hashResult = await pool.query(`
              SELECT otp_hash
              FROM app.otp_requests 
              WHERE id = $1
            `, [newOtpRecord.id]);
            
            if (hashResult.rows.length > 0) {
              const isValid = await bcrypt.compare(testCode, hashResult.rows[0].otp_hash);
              console.log(`Code ${testCode}: ${isValid ? '✅ MATCH!' : '❌ No match'}`);
              
              if (isValid) {
                console.log(`🎉 Found the correct OTP code: ${testCode}`);
                
                // Test verification with this code
                console.log('\n5️⃣ Testing OTP verification with correct code...');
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
                } else {
                  console.log('❌ OTP verification failed even with correct code');
                }
                break;
              }
            }
          } catch (error) {
            console.log(`Code ${testCode}: ❌ Error - ${error.message}`);
          }
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  } finally {
    await pool.end();
  }
}

debugOTPVerification();
