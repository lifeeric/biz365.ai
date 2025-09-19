const https = require('https');

async function verifyGoogleOAuthConfig() {
  console.log('🔍 VERIFYING GOOGLE OAUTH CONFIGURATION\n');
  
  try {
    // 1. Test OAuth initiation and capture the exact redirect URL
    console.log('1️⃣ Testing OAuth Initiation...');
    const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
    
    if (oauthResponse.status === 302 && oauthResponse.headers.location) {
      const redirectUrl = oauthResponse.headers.location;
      console.log('✅ OAuth redirect URL:', redirectUrl);
      
      const url = new URL(redirectUrl);
      const params = {
        client_id: url.searchParams.get('client_id'),
        redirect_uri: url.searchParams.get('redirect_uri'),
        scope: url.searchParams.get('scope'),
        response_type: url.searchParams.get('response_type'),
        state: url.searchParams.get('state'),
        access_type: url.searchParams.get('access_type'),
        prompt: url.searchParams.get('prompt'),
        include_granted_scopes: url.searchParams.get('include_granted_scopes')
      };
      
      console.log('\n📋 OAuth Parameters:');
      Object.entries(params).forEach(([key, value]) => {
        console.log(`  ${key}: ${value}`);
      });
      
      // Expected values from your Google Console
      const expected = {
        client_id: '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com',
        redirect_uri: 'https://api.biz365.ai/oauth/google/callback',
        scope: 'profile email',
        response_type: 'code'
      };
      
      console.log('\n🔍 Configuration Verification:');
      Object.entries(expected).forEach(([key, expectedValue]) => {
        const actualValue = params[key];
        const matches = actualValue === expectedValue;
        console.log(`  ${key}: ${matches ? '✅ MATCH' : '❌ MISMATCH'}`);
        if (!matches) {
          console.log(`    Expected: ${expectedValue}`);
          console.log(`    Actual:   ${actualValue}`);
        }
      });
      
      // 2. Test with a fake authorization code to see the exact error
      console.log('\n2️⃣ Testing Callback with Fake Authorization Code...');
      const fakeCode = 'fake_authorization_code_12345';
      const callbackUrl = `https://api.biz365.ai/oauth/google/callback?code=${fakeCode}&state=${params.state}`;
      
      try {
        const callbackResponse = await makeRequest(callbackUrl);
        console.log('Callback Status:', callbackResponse.status);
        console.log('Callback Redirect:', callbackResponse.headers.location);
        
        if (callbackResponse.headers.location) {
          const errorUrl = new URL(callbackResponse.headers.location);
          console.log('Error Parameters:');
          console.log('  error:', errorUrl.searchParams.get('error'));
          console.log('  error_description:', errorUrl.searchParams.get('error_description'));
          console.log('  message:', errorUrl.searchParams.get('message'));
        }
      } catch (callbackError) {
        console.log('Callback Error:', callbackError.message);
      }
      
    } else {
      console.log('❌ OAuth initiation failed');
    }
    
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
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

verifyGoogleOAuthConfig().catch(console.error);
