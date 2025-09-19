const fetch = require('node-fetch');

const API_BASE = 'https://api.biz365.ai';

async function testBackendAPI() {
  try {
    console.log('🔍 Testing Backend API Endpoints...');
    
    // 1. Test health endpoint
    console.log('\n1️⃣ Testing Health Endpoint...');
    try {
      const healthResponse = await fetch(`${API_BASE}/health`);
      const healthData = await healthResponse.text();
      console.log(`Health Status: ${healthResponse.status}`);
      console.log(`Health Response: ${healthData}`);
    } catch (error) {
      console.log('❌ Health endpoint failed:', error.message);
    }
    
    // 2. Test OAuth status endpoint
    console.log('\n2️⃣ Testing OAuth Status Endpoint...');
    try {
      const oauthStatusResponse = await fetch(`${API_BASE}/oauth/status`);
      const oauthStatusData = await oauthStatusResponse.text();
      console.log(`OAuth Status: ${oauthStatusResponse.status}`);
      console.log(`OAuth Status Response: ${oauthStatusData}`);
    } catch (error) {
      console.log('❌ OAuth status endpoint failed:', error.message);
    }
    
    // 3. Test OTP request endpoint
    console.log('\n3️⃣ Testing OTP Request Endpoint...');
    try {
      const otpRequestResponse = await fetch(`${API_BASE}/auth/request-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'test@example.com',
          purpose: 'login'
        })
      });
      const otpRequestData = await otpRequestResponse.text();
      console.log(`OTP Request Status: ${otpRequestResponse.status}`);
      console.log(`OTP Request Response: ${otpRequestData}`);
    } catch (error) {
      console.log('❌ OTP request endpoint failed:', error.message);
    }
    
    // 4. Test OTP verification endpoint
    console.log('\n4️⃣ Testing OTP Verification Endpoint...');
    try {
      const otpVerifyResponse = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'cmwork4ai@gmail.com',
          code: '123456',
          purpose: 'login'
        })
      });
      const otpVerifyData = await otpVerifyResponse.text();
      console.log(`OTP Verify Status: ${otpVerifyResponse.status}`);
      console.log(`OTP Verify Response: ${otpVerifyData}`);
    } catch (error) {
      console.log('❌ OTP verification endpoint failed:', error.message);
    }
    
    // 5. Test Google OAuth callback URL
    console.log('\n5️⃣ Testing Google OAuth Callback URL...');
    try {
      const oauthCallbackResponse = await fetch(`${API_BASE}/oauth/google/callback?code=test&state=test`);
      const oauthCallbackData = await oauthCallbackResponse.text();
      console.log(`OAuth Callback Status: ${oauthCallbackResponse.status}`);
      console.log(`OAuth Callback Response: ${oauthCallbackData.substring(0, 200)}...`);
    } catch (error) {
      console.log('❌ OAuth callback endpoint failed:', error.message);
    }
    
    // 6. Test Google OAuth initiation
    console.log('\n6️⃣ Testing Google OAuth Initiation...');
    try {
      const oauthInitResponse = await fetch(`${API_BASE}/oauth/google`);
      const oauthInitData = await oauthInitResponse.text();
      console.log(`OAuth Init Status: ${oauthInitResponse.status}`);
      console.log(`OAuth Init Response: ${oauthInitData.substring(0, 200)}...`);
    } catch (error) {
      console.log('❌ OAuth initiation endpoint failed:', error.message);
    }
    
    // 7. Test auth/me endpoint
    console.log('\n7️⃣ Testing Auth/Me Endpoint...');
    try {
      const authMeResponse = await fetch(`${API_BASE}/auth/me`);
      const authMeData = await authMeResponse.text();
      console.log(`Auth/Me Status: ${authMeResponse.status}`);
      console.log(`Auth/Me Response: ${authMeData}`);
    } catch (error) {
      console.log('❌ Auth/me endpoint failed:', error.message);
    }
    
  } catch (error) {
    console.error('❌ API test error:', error);
  }
}

testBackendAPI();
