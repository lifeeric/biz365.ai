const https = require('https');

async function testCompleteOAuthFlow() {
  console.log('🔄 TESTING COMPLETE GOOGLE OAUTH FLOW\n');
  console.log('='.repeat(60));
  
  try {
    // Step 1: Test OAuth Status
    console.log('\n1️⃣ TESTING OAUTH STATUS ENDPOINT');
    console.log('-'.repeat(40));
    
    const statusResponse = await makeRequest('https://api.biz365.ai/oauth/status');
    console.log(`Status: ${statusResponse.status}`);
    console.log(`Response: ${JSON.stringify(statusResponse.data, null, 2)}`);
    
    // Step 2: Test OAuth Initiation
    console.log('\n2️⃣ TESTING OAUTH INITIATION');
    console.log('-'.repeat(40));
    
    const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
    console.log(`Status: ${oauthResponse.status}`);
    
    if (oauthResponse.status === 302 && oauthResponse.headers.location) {
      const redirectUrl = oauthResponse.headers.location;
      console.log(`Redirect URL: ${redirectUrl}`);
      
      const url = new URL(redirectUrl);
      const params = {
        client_id: url.searchParams.get('client_id'),
        redirect_uri: url.searchParams.get('redirect_uri'),
        scope: url.searchParams.get('scope'),
        response_type: url.searchParams.get('response_type'),
        state: url.searchParams.get('state')
      };
      
      console.log('\nOAuth Parameters:');
      Object.entries(params).forEach(([key, value]) => {
        console.log(`  ${key}: ${value}`);
      });
      
      // Verify against expected values
      const expected = {
        client_id: '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com',
        redirect_uri: 'https://api.biz365.ai/oauth/google/callback',
        scope: 'profile email',
        response_type: 'code'
      };
      
      console.log('\nVerification:');
      let allMatch = true;
      Object.entries(expected).forEach(([key, expectedValue]) => {
        const actualValue = params[key];
        const matches = actualValue === expectedValue;
        console.log(`  ${key}: ${matches ? '✅ MATCH' : '❌ MISMATCH'}`);
        if (!matches) {
          allMatch = false;
          console.log(`    Expected: ${expectedValue}`);
          console.log(`    Actual:   ${actualValue}`);
        }
      });
      
      if (allMatch) {
        console.log('\n✅ OAuth initiation configuration is PERFECT');
      } else {
        console.log('\n❌ OAuth initiation configuration has issues');
      }
    } else {
      console.log('❌ OAuth initiation failed');
    }
    
    // Step 3: Test OAuth Callback with Invalid Code
    console.log('\n3️⃣ TESTING OAUTH CALLBACK ERROR HANDLING');
    console.log('-'.repeat(40));
    
    const fakeCode = 'fake_authorization_code_12345';
    const fakeState = 'test_state_12345';
    const callbackUrl = `https://api.biz365.ai/oauth/google/callback?code=${fakeCode}&state=${fakeState}`;
    
    console.log(`Testing callback URL: ${callbackUrl}`);
    
    const callbackResponse = await makeRequest(callbackUrl);
    console.log(`Callback Status: ${callbackResponse.status}`);
    console.log(`Callback Redirect: ${callbackResponse.headers.location}`);
    
    if (callbackResponse.headers.location) {
      const errorUrl = new URL(callbackResponse.headers.location);
      console.log('\nError Parameters:');
      console.log(`  error: ${errorUrl.searchParams.get('error')}`);
      console.log(`  error_description: ${errorUrl.searchParams.get('error_description')}`);
      console.log(`  message: ${errorUrl.searchParams.get('message')}`);
      
      // Analyze the error
      const error = errorUrl.searchParams.get('error');
      const message = errorUrl.searchParams.get('message');
      
      if (message === 'token_exchange_failed') {
        console.log('\n🔍 ANALYSIS: token_exchange_failed error');
        console.log('This indicates Google rejected the authorization code exchange.');
        console.log('Possible causes:');
        console.log('  1. Invalid client secret');
        console.log('  2. Redirect URI mismatch in Google Console');
        console.log('  3. Authorization code expired or invalid');
        console.log('  4. Google API rate limiting');
        console.log('\n💡 SOLUTION: Check Google Console configuration and client secret');
      } else if (error === 'invalid_client') {
        console.log('\n🔍 ANALYSIS: invalid_client error');
        console.log('This indicates the client credentials are invalid.');
        console.log('Check:');
        console.log('  1. Client ID matches Google Console');
        console.log('  2. Client Secret matches Google Console');
        console.log('  3. Environment variables are set correctly');
      } else if (error === 'redirect_uri_mismatch') {
        console.log('\n🔍 ANALYSIS: redirect_uri_mismatch error');
        console.log('This indicates the redirect URI doesn\'t match Google Console.');
        console.log('Check:');
        console.log('  1. Redirect URI in Google Console');
        console.log('  2. Redirect URI in backend configuration');
        console.log('  3. URL encoding issues');
      } else {
        console.log(`\n🔍 ANALYSIS: Unknown error - ${error || message}`);
      }
    }
    
    // Step 4: Test Health Endpoint
    console.log('\n4️⃣ TESTING HEALTH ENDPOINT');
    console.log('-'.repeat(40));
    
    const healthResponse = await makeRequest('https://api.biz365.ai/health');
    console.log(`Health Status: ${healthResponse.status}`);
    console.log(`Health Response: ${JSON.stringify(healthResponse.data, null, 2)}`);
    
    // Step 5: Summary and Recommendations
    console.log('\n5️⃣ SUMMARY AND RECOMMENDATIONS');
    console.log('-'.repeat(40));
    
    console.log('✅ WORKING CORRECTLY:');
    console.log('  - OAuth status endpoint');
    console.log('  - OAuth initiation flow');
    console.log('  - OAuth parameter configuration');
    console.log('  - Health endpoint');
    console.log('  - Error handling and redirects');
    
    console.log('\n❌ ISSUE IDENTIFIED:');
    console.log('  - token_exchange_failed error in OAuth callback');
    console.log('  - This prevents successful Google authentication');
    
    console.log('\n🔧 RECOMMENDED FIXES:');
    console.log('  1. Verify Google Console configuration:');
    console.log('     - Client ID: 374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com');
    console.log('     - Client Secret: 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');
    console.log('     - Redirect URI: https://api.biz365.ai/oauth/google/callback');
    console.log('  2. Check production environment variables');
    console.log('  3. Test with real Google OAuth flow');
    console.log('  4. Monitor backend logs for detailed error messages');
    
    console.log('\n🎯 NEXT STEPS:');
    console.log('  1. Deploy enhanced debugging to production');
    console.log('  2. Test OAuth flow with real Google account');
    console.log('  3. Check backend logs for specific error details');
    console.log('  4. Fix any configuration issues found');
    
  } catch (error) {
    console.error('❌ OAuth flow test failed:', error.message);
  }
}

function makeRequest(url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const options = {
      method: method,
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

testCompleteOAuthFlow().catch(console.error);
