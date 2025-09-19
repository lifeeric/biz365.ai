const https = require('https');

async function testOAuthCookieFlow() {
  console.log('🍪 TESTING OAUTH COOKIE FLOW WITH CROSS-DOMAIN FIXES\n');
  console.log('='.repeat(70));
  
  try {
    // Test 1: OAuth Initiation
    console.log('\n1️⃣ TESTING OAUTH INITIATION');
    console.log('-'.repeat(40));
    
    const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
    console.log(`Status: ${oauthResponse.status}`);
    
    if (oauthResponse.status === 302) {
      console.log('✅ OAuth initiation successful');
      console.log(`Redirect: ${oauthResponse.headers.location}`);
      
      // Check for session cookies
      const setCookieHeaders = oauthResponse.headers['set-cookie'];
      if (setCookieHeaders) {
        console.log('\nSession cookies set:');
        setCookieHeaders.forEach(cookie => {
          console.log(`  ${cookie}`);
        });
      }
    } else {
      console.log('❌ OAuth initiation failed');
    }
    
    // Test 2: OAuth Callback (will fail but show cookie handling)
    console.log('\n2️⃣ TESTING OAUTH CALLBACK COOKIE HANDLING');
    console.log('-'.repeat(40));
    
    const fakeCode = 'test_authorization_code_12345';
    const fakeState = 'test_state_12345';
    const callbackUrl = `https://api.biz365.ai/oauth/google/callback?code=${fakeCode}&state=${fakeState}`;
    
    console.log(`Testing: ${callbackUrl}`);
    
    const callbackResponse = await makeRequest(callbackUrl);
    console.log(`Status: ${callbackResponse.status}`);
    console.log(`Redirect: ${callbackResponse.headers.location}`);
    
    // Check for JWT cookies
    const callbackCookies = callbackResponse.headers['set-cookie'];
    if (callbackCookies) {
      console.log('\nJWT cookies set during callback:');
      callbackCookies.forEach(cookie => {
        console.log(`  ${cookie}`);
        
        // Parse cookie to check domain
        if (cookie.includes('auth_token')) {
          console.log('  ✅ JWT cookie found');
          if (cookie.includes('Domain=.biz365.ai')) {
            console.log('  ✅ Cross-domain cookie configuration correct');
          } else {
            console.log('  ❌ Cross-domain cookie configuration missing');
          }
          if (cookie.includes('HttpOnly')) {
            console.log('  ✅ HttpOnly flag set (secure)');
          } else {
            console.log('  ❌ HttpOnly flag missing');
          }
          if (cookie.includes('SameSite=Lax')) {
            console.log('  ✅ SameSite=Lax (compatible)');
          } else {
            console.log('  ❌ SameSite configuration incorrect');
          }
        }
      });
    } else {
      console.log('No cookies set (expected for test with invalid code)');
    }
    
    // Test 3: Health Check
    console.log('\n3️⃣ TESTING HEALTH ENDPOINT');
    console.log('-'.repeat(40));
    
    const healthResponse = await makeRequest('https://api.biz365.ai/health');
    console.log(`Status: ${healthResponse.status}`);
    console.log(`Response: ${JSON.stringify(healthResponse.data, null, 2)}`);
    
    // Test 4: Cookie Domain Analysis
    console.log('\n4️⃣ COOKIE DOMAIN ANALYSIS');
    console.log('-'.repeat(40));
    
    console.log('Expected Cookie Configuration:');
    console.log('  Name: auth_token');
    console.log('  Domain: .biz365.ai (enables cross-subdomain sharing)');
    console.log('  Path: /');
    console.log('  HttpOnly: true');
    console.log('  Secure: true (in production)');
    console.log('  SameSite: Lax');
    console.log('  MaxAge: 604800000 (7 days)');
    
    console.log('\nCross-Domain Cookie Flow:');
    console.log('  1. User visits app.biz365.ai');
    console.log('  2. Clicks "Login with Google"');
    console.log('  3. Redirected to api.biz365.ai/oauth/google');
    console.log('  4. Google OAuth flow completes');
    console.log('  5. Redirected to api.biz365.ai/oauth/google/callback');
    console.log('  6. Backend sets cookie with domain=.biz365.ai');
    console.log('  7. Redirected to app.biz365.ai');
    console.log('  8. Frontend can read cookie from .biz365.ai domain');
    console.log('  9. User is logged in successfully');
    
    console.log('\n5️⃣ RECOMMENDATIONS');
    console.log('-'.repeat(40));
    
    console.log('✅ IMPLEMENTED FIXES:');
    console.log('  - Added domain=.biz365.ai to OAuth callbacks');
    console.log('  - Added domain=.biz365.ai to JWT service');
    console.log('  - Added COOKIE_DOMAIN environment variable');
    console.log('  - Updated all environment files');
    console.log('  - Fixed SameSite policy to "lax"');
    
    console.log('\n🔧 NEXT STEPS:');
    console.log('  1. Deploy these changes to production');
    console.log('  2. Test OAuth flow with real Google account');
    console.log('  3. Verify cookie is set with correct domain');
    console.log('  4. Verify frontend can read the cookie');
    console.log('  5. Test complete login flow');
    
    console.log('\n📋 VERIFICATION CHECKLIST:');
    console.log('  □ Cookie domain is .biz365.ai');
    console.log('  □ Cookie is HttpOnly');
    console.log('  □ Cookie is Secure in production');
    console.log('  □ Cookie SameSite is Lax');
    console.log('  □ Frontend can read cookie');
    console.log('  □ OAuth flow completes successfully');
    console.log('  □ User is logged in after OAuth');
    
  } catch (error) {
    console.error('❌ OAuth cookie flow test failed:', error.message);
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

testOAuthCookieFlow().catch(console.error);
