const http = require('http');

async function testBackend() {
  console.log('🧪 TESTING BACKEND ENDPOINTS...\n');
  
  const baseUrl = 'http://localhost:3000';
  
  // Test 1: Health check
  console.log('1️⃣ Testing Health Check...');
  try {
    const healthResponse = await makeRequest(`${baseUrl}/health`);
    console.log('✅ Health check:', healthResponse.status);
    if (healthResponse.data) {
      console.log('   Database status:', healthResponse.data.database || 'unknown');
    }
  } catch (error) {
    console.log('❌ Health check failed:', error.message);
  }
  
  // Test 2: Request OTP for login
  console.log('\n2️⃣ Testing OTP Request (Login)...');
  try {
    const otpResponse = await makeRequest(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        purpose: 'login'
      })
    });
    console.log('✅ OTP request status:', otpResponse.status);
    if (otpResponse.data) {
      console.log('   Response:', otpResponse.data.message || otpResponse.data.error);
    }
  } catch (error) {
    console.log('❌ OTP request failed:', error.message);
  }
  
  // Test 3: Request OTP for signup
  console.log('\n3️⃣ Testing OTP Request (Signup)...');
  try {
    const signupResponse = await makeRequest(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'newuser@example.com',
        purpose: 'signup'
      })
    });
    console.log('✅ Signup OTP request status:', signupResponse.status);
    if (signupResponse.data) {
      console.log('   Response:', signupResponse.data.message || signupResponse.data.error);
    }
  } catch (error) {
    console.log('❌ Signup OTP request failed:', error.message);
  }
  
  console.log('\n🎯 BACKEND TEST COMPLETED!');
}

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const requestOptions = {
      method: options.method || 'GET',
      headers: options.headers || {},
      ...options
    };
    
    const req = http.request(url, requestOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({ status: res.statusCode, data: jsonData });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });
    
    req.on('error', reject);
    
    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

// Wait a bit for server to start, then test
setTimeout(testBackend, 3000);
