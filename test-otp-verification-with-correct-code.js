const fetch = require('node-fetch');

const API_BASE = 'https://api.biz365.ai';

async function testOTPVerificationWithCorrectCode() {
  try {
    console.log('🔍 Testing OTP Verification with Correct Code...');
    
    const email = 'cmwork4ai@gmail.com';
    const correctCode = '123456'; // We know this is the correct code from our test
    
    console.log('\n1️⃣ Testing OTP verification with correct code...');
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
      
      if (otpVerifyData.user) {
        console.log('User details:', {
          id: otpVerifyData.user.id,
          email: otpVerifyData.user.email,
          firstName: otpVerifyData.user.firstName,
          lastName: otpVerifyData.user.lastName
        });
      }
    } else {
      console.log('❌ OTP verification failed');
      console.log('Error details:', otpVerifyData);
    }
    
    // 2. Test with wrong code
    console.log('\n2️⃣ Testing with wrong OTP code...');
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
  }
}

testOTPVerificationWithCorrectCode();
