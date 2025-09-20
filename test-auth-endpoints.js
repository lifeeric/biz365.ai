/**
 * Test authentication endpoints to see what's not working
 */

const fetch = require('node-fetch');

async function testAuthEndpoints() {
  console.log('🔍 Testing Authentication Endpoints...\n');
  
  const baseUrl = 'https://api.biz365.ai';
  
  try {
    // Test 1: Health endpoint
    console.log('1️⃣ Testing health endpoint...');
    try {
      const healthResponse = await fetch(`${baseUrl}/health`);
      const healthData = await healthResponse.json();
      console.log('✅ Health endpoint:', healthResponse.status, healthData);
    } catch (error) {
      console.log('❌ Health endpoint failed:', error.message);
    }
    
    // Test 2: Login endpoint with admin credentials
    console.log('\n2️⃣ Testing login endpoint...');
    try {
      const loginResponse = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'admin@biz365.ai',
          password: 'admin123'
        })
      });
      
      const loginData = await loginResponse.json();
      console.log('Login response status:', loginResponse.status);
      console.log('Login response data:', loginData);
      
      if (loginResponse.ok && loginData.token) {
        console.log('✅ Login successful - token received');
        
        // Test 3: Protected endpoint with token
        console.log('\n3️⃣ Testing protected endpoint with token...');
        try {
          const protectedResponse = await fetch(`${baseUrl}/auth/me`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${loginData.token}`,
              'Content-Type': 'application/json',
            }
          });
          
          const protectedData = await protectedResponse.json();
          console.log('Protected endpoint status:', protectedResponse.status);
          console.log('Protected endpoint data:', protectedData);
          
          if (protectedResponse.ok) {
            console.log('✅ Protected endpoint accessible with token');
          } else {
            console.log('❌ Protected endpoint failed:', protectedData);
          }
        } catch (error) {
          console.log('❌ Protected endpoint error:', error.message);
        }
      } else {
        console.log('❌ Login failed:', loginData);
      }
    } catch (error) {
      console.log('❌ Login endpoint error:', error.message);
    }
    
    // Test 4: OAuth initiation endpoint
    console.log('\n4️⃣ Testing OAuth initiation endpoint...');
    try {
      const oauthResponse = await fetch(`${baseUrl}/oauth/google`);
      console.log('OAuth initiation status:', oauthResponse.status);
      
      if (oauthResponse.status === 302 || oauthResponse.status === 200) {
        console.log('✅ OAuth initiation endpoint working');
      } else {
        console.log('❌ OAuth initiation failed:', oauthResponse.status);
      }
    } catch (error) {
      console.log('❌ OAuth initiation error:', error.message);
    }
    
    // Test 5: CORS headers
    console.log('\n5️⃣ Testing CORS headers...');
    try {
      const corsResponse = await fetch(`${baseUrl}/health`, {
        method: 'OPTIONS',
        headers: {
          'Origin': 'https://app.biz365.ai',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Content-Type, Authorization'
        }
      });
      
      console.log('CORS preflight status:', corsResponse.status);
      console.log('CORS headers:', {
        'Access-Control-Allow-Origin': corsResponse.headers.get('Access-Control-Allow-Origin'),
        'Access-Control-Allow-Methods': corsResponse.headers.get('Access-Control-Allow-Methods'),
        'Access-Control-Allow-Headers': corsResponse.headers.get('Access-Control-Allow-Headers'),
        'Access-Control-Allow-Credentials': corsResponse.headers.get('Access-Control-Allow-Credentials')
      });
      
      if (corsResponse.status === 204) {
        console.log('✅ CORS preflight working');
      } else {
        console.log('❌ CORS preflight failed');
      }
    } catch (error) {
      console.log('❌ CORS test error:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Test suite failed:', error.message);
  }
}

testAuthEndpoints().catch(console.error);
