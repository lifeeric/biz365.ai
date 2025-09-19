const fetch = require('node-fetch');

const API_BASE = 'https://api.biz365.ai';

async function testOTPWithCorrectEmail() {
  try {
    console.log('🔍 Testing OTP with correct email...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '123456';
    
    // 1. Test OTP request with correct email
    console.log('\n1️⃣ Testing OTP Request with correct email...');
    try {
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
    } catch (error) {
      console.log('❌ OTP request failed:', error.message);
    }
    
    // 2. Test OTP verification with correct email
    console.log('\n2️⃣ Testing OTP Verification with correct email...');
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
      console.log(`OTP Verify Response:`, otpVerifyData);
    } catch (error) {
      console.log('❌ OTP verification failed:', error.message);
    }
    
    // 3. Test with a non-existent email
    console.log('\n3️⃣ Testing OTP Request with non-existent email...');
    try {
      const otpRequestResponse = await fetch(`${API_BASE}/auth/request-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'nonexistent@example.com',
          purpose: 'login'
        })
      });
      const otpRequestData = await otpRequestResponse.json();
      console.log(`OTP Request Status: ${otpRequestResponse.status}`);
      console.log(`OTP Request Response:`, otpRequestData);
    } catch (error) {
      console.log('❌ OTP request failed:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Test error:', error);
  }
}

testOTPWithCorrectEmail();
