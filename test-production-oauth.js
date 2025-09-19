const https = require('https');

async function testProductionOAuth() {
  console.log('🔍 TESTING PRODUCTION OAUTH STATUS\n');
  
  try {
    // Test OAuth status endpoint
    console.log('1️⃣ Testing OAuth Status Endpoint...');
    const statusResponse = await makeRequest('https://api.biz365.ai/oauth/status');
    console.log('OAuth Status:', JSON.stringify(statusResponse, null, 2));
    console.log('');
    
    // Test Google OAuth initiation
    console.log('2️⃣ Testing Google OAuth Initiation...');
    try {
      const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
      console.log('OAuth Response Status:', oauthResponse.status || 'Redirect');
      console.log('OAuth Response Headers:', oauthResponse.headers);
    } catch (oauthError) {
      console.log('OAuth Initiation Error:', oauthError.message);
    }
    console.log('');
    
    // Test OAuth callback with invalid code (should show error handling)
    console.log('3️⃣ Testing OAuth Callback Error Handling...');
    try {
      const callbackResponse = await makeRequest('https://api.biz365.ai/oauth/google/callback?code=invalid&state=test');
      console.log('Callback Response Status:', callbackResponse.status || 'Redirect');
      console.log('Callback Response Headers:', callbackResponse.headers);
    } catch (callbackError) {
      console.log('Callback Error:', callbackError.message);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

function makeRequest(url) {
  return new Promise((resolve, reject) => {
    const options = {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    };
    
    const req = https.request(url, options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: jsonData
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: data,
            isRedirect: res.statusCode >= 300 && res.statusCode < 400
          });
        }
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    req.end();
  });
}

testProductionOAuth().catch(console.error);
