const https = require('https');

async function testPassportProduction() {
  console.log('🔍 TESTING PRODUCTION PASSPORT STRATEGY\n');
  
  try {
    // 1. Test OAuth Status Endpoint
    console.log('1️⃣ Testing OAuth Status Endpoint...');
    const statusResponse = await makeRequest('https://api.biz365.ai/oauth/status');
    console.log('OAuth Status Response:', JSON.stringify(statusResponse.data, null, 2));
    console.log('');

    // 2. Test Google OAuth Initiation
    console.log('2️⃣ Testing Google OAuth Initiation...');
    try {
      const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
      console.log('OAuth Initiation Status:', oauthResponse.status);
      console.log('Redirect Location:', oauthResponse.headers.location);
      
      // Parse the redirect URL to check parameters
      if (oauthResponse.headers.location) {
        const url = new URL(oauthResponse.headers.location);
        console.log('Google OAuth URL Parameters:');
        console.log('  - client_id:', url.searchParams.get('client_id'));
        console.log('  - redirect_uri:', url.searchParams.get('redirect_uri'));
        console.log('  - scope:', url.searchParams.get('scope'));
        console.log('  - response_type:', url.searchParams.get('response_type'));
        
        // Verify credentials
        const expectedClientId = '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com';
        const expectedRedirectUri = 'https://api.biz365.ai/oauth/google/callback';
        
        console.log('\n🔍 CREDENTIAL VERIFICATION:');
        console.log('Client ID matches:', url.searchParams.get('client_id') === expectedClientId ? '✅ YES' : '❌ NO');
        console.log('Redirect URI matches:', url.searchParams.get('redirect_uri') === expectedRedirectUri ? '✅ YES' : '❌ NO');
        console.log('Scope includes profile:', url.searchParams.get('scope')?.includes('profile') ? '✅ YES' : '❌ NO');
        console.log('Scope includes email:', url.searchParams.get('scope')?.includes('email') ? '✅ YES' : '❌ NO');
      }
    } catch (oauthError) {
      console.log('OAuth Initiation Error:', oauthError.message);
    }
    console.log('');

    // 3. Test OAuth Callback with Invalid Code
    console.log('3️⃣ Testing OAuth Callback Error Handling...');
    try {
      const callbackResponse = await makeRequest('https://api.biz365.ai/oauth/google/callback?code=invalid&state=test');
      console.log('Callback Response Status:', callbackResponse.status);
      console.log('Callback Redirect Location:', callbackResponse.headers.location);
      
      // Check if it redirects to error page
      if (callbackResponse.headers.location) {
        const url = new URL(callbackResponse.headers.location);
        console.log('Error Page Parameters:');
        console.log('  - error:', url.searchParams.get('error'));
        console.log('  - error_description:', url.searchParams.get('error_description'));
        console.log('  - message:', url.searchParams.get('message'));
      }
    } catch (callbackError) {
      console.log('Callback Error:', callbackError.message);
    }
    console.log('');

    // 4. Test Health Endpoint
    console.log('4️⃣ Testing Health Endpoint...');
    try {
      const healthResponse = await makeRequest('https://api.biz365.ai/health');
      console.log('Health Status:', healthResponse.status);
      console.log('Health Response:', JSON.stringify(healthResponse.data, null, 2));
    } catch (healthError) {
      console.log('Health Check Error:', healthError.message);
    }

  } catch (error) {
    console.error('❌ Production test failed:', error.message);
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

testPassportProduction().catch(console.error);
