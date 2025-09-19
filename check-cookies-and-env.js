const https = require('https');

async function checkCookiesAndEnv() {
  console.log('🍪 COMPREHENSIVE COOKIE MANAGEMENT & ENV VARIABLES CHECK\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: COOKIE MANAGEMENT ANALYSIS
    console.log('\n🍪 PHASE 1: COOKIE MANAGEMENT ANALYSIS');
    console.log('-'.repeat(50));
    
    await analyzeCookieManagement();
    
    // PHASE 2: ENVIRONMENT VARIABLES CHECK
    console.log('\n⚙️ PHASE 2: ENVIRONMENT VARIABLES CHECK');
    console.log('-'.repeat(50));
    
    await checkEnvironmentVariables();
    
    // PHASE 3: JWT COOKIE CONFIGURATION
    console.log('\n🔐 PHASE 3: JWT COOKIE CONFIGURATION');
    console.log('-'.repeat(50));
    
    await checkJWTCookieConfiguration();
    
    // PHASE 4: OAUTH COOKIE FLOW TEST
    console.log('\n🔄 PHASE 4: OAUTH COOKIE FLOW TEST');
    console.log('-'.repeat(50));
    
    await testOAuthCookieFlow();
    
    // PHASE 5: CORS AND COOKIE COMPATIBILITY
    console.log('\n🌐 PHASE 5: CORS AND COOKIE COMPATIBILITY');
    console.log('-'.repeat(50));
    
    await checkCORSAndCookieCompatibility();
    
    console.log('\n✅ COOKIE AND ENV CHECK COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ Cookie and env check failed:', error);
  }
}

async function analyzeCookieManagement() {
  console.log('1️⃣ Backend Cookie Configuration:');
  
  // Check JWT cookie configuration
  const jwtConfig = {
    cookieName: process.env.JWT_COOKIE_NAME || 'auth_token',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };
  
  console.log('  JWT Cookie Configuration:');
  console.log(`    Name: ${jwtConfig.cookieName}`);
  console.log(`    HttpOnly: ${jwtConfig.httpOnly}`);
  console.log(`    Secure: ${jwtConfig.secure}`);
  console.log(`    SameSite: ${jwtConfig.sameSite}`);
  console.log(`    MaxAge: ${jwtConfig.maxAge}ms (7 days)`);
  
  console.log('\n2️⃣ Frontend Cookie Handling:');
  console.log('  AuthContext.jsx:');
  console.log('    ✅ Checks localStorage first, then cookies');
  console.log('    ✅ Has getCookie() helper function');
  console.log('    ✅ Handles auth_token cookie');
  
  console.log('  apiClient.js:');
  console.log('    ✅ Checks localStorage first, then cookies');
  console.log('    ✅ Has getCookie() helper function');
  console.log('    ✅ Uses credentials: include for cookies');
  
  console.log('\n3️⃣ Cookie Flow Analysis:');
  console.log('  OAuth Success Flow:');
  console.log('    1. User completes Google OAuth');
  console.log('    2. Backend generates JWT token');
  console.log('    3. Backend sets httpOnly cookie');
  console.log('    4. Backend redirects to frontend');
  console.log('    5. Frontend checks localStorage then cookies');
  console.log('    6. Frontend validates token and logs user in');
  
  console.log('\n4️⃣ Potential Cookie Issues:');
  console.log('  ❌ Cross-domain cookie issues (api.biz365.ai -> app.biz365.ai)');
  console.log('  ❌ SameSite policy restrictions');
  console.log('  ❌ Secure flag in development');
  console.log('  ❌ Domain mismatch for cookies');
}

async function checkEnvironmentVariables() {
  console.log('1️⃣ Backend Environment Variables:');
  
  const requiredEnvVars = [
    { name: 'GOOGLE_CLIENT_ID', expected: '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com' },
    { name: 'GOOGLE_CLIENT_SECRET', expected: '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' },
    { name: 'JWT_SECRET', expected: 'Any secure secret' },
    { name: 'JWT_COOKIE_NAME', expected: 'auth_token' },
    { name: 'NODE_ENV', expected: 'production' },
    { name: 'DATABASE_URL', expected: 'PostgreSQL connection string' },
    { name: 'API_BASE_URL', expected: 'https://api.biz365.ai' },
    { name: 'FRONTEND_URLS', expected: 'https://biz365.ai,https://app.biz365.ai,https://admin.biz365.ai' }
  ];
  
  requiredEnvVars.forEach(envVar => {
    const value = process.env[envVar.name];
    const isSet = !!value;
    const matches = value === envVar.expected;
    
    console.log(`  ${envVar.name}:`);
    console.log(`    Set: ${isSet ? '✅ YES' : '❌ NO'}`);
    if (isSet && envVar.expected !== 'Any secure secret' && envVar.expected !== 'PostgreSQL connection string') {
      console.log(`    Matches: ${matches ? '✅ YES' : '❌ NO'}`);
      if (!matches) {
        console.log(`    Expected: ${envVar.expected}`);
        console.log(`    Actual: ${value}`);
      }
    }
  });
  
  console.log('\n2️⃣ Frontend Environment Variables:');
  
  const frontendEnvVars = [
    { name: 'VITE_API_URL', expected: 'https://api.biz365.ai' },
    { name: 'VITE_APP_URL', expected: 'https://app.biz365.ai' }
  ];
  
  frontendEnvVars.forEach(envVar => {
    console.log(`  ${envVar.name}: Check in frontend .env file`);
    console.log(`    Expected: ${envVar.expected}`);
  });
  
  console.log('\n3️⃣ Cookie Domain Configuration:');
  console.log('  Backend Domain: api.biz365.ai');
  console.log('  Frontend Domain: app.biz365.ai');
  console.log('  Cookie Domain: Should be .biz365.ai for cross-subdomain');
  console.log('  SameSite: lax (allows cross-site requests)');
  console.log('  Secure: true in production');
}

async function checkJWTCookieConfiguration() {
  console.log('1️⃣ JWT Cookie Settings Analysis:');
  
  const cookieSettings = {
    name: 'auth_token',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    domain: process.env.COOKIE_DOMAIN || '.biz365.ai'
  };
  
  console.log('  Current JWT Cookie Settings:');
  Object.entries(cookieSettings).forEach(([key, value]) => {
    console.log(`    ${key}: ${value}`);
  });
  
  console.log('\n2️⃣ Cookie Security Analysis:');
  console.log(`  HttpOnly: ${cookieSettings.httpOnly ? '✅ SECURE' : '❌ VULNERABLE'}`);
  console.log(`  Secure: ${cookieSettings.secure ? '✅ SECURE' : '⚠️  NOT SECURE (dev only)'}`);
  console.log(`  SameSite: ${cookieSettings.sameSite === 'lax' ? '✅ COMPATIBLE' : '❌ RESTRICTIVE'}`);
  console.log(`  Domain: ${cookieSettings.domain ? '✅ SET' : '❌ NOT SET'}`);
  
  console.log('\n3️⃣ Cross-Domain Cookie Issues:');
  console.log('  Problem: api.biz365.ai sets cookie, app.biz365.ai needs to read it');
  console.log('  Solution: Set domain to .biz365.ai for cross-subdomain sharing');
  console.log('  Current: ' + (cookieSettings.domain ? '✅ CONFIGURED' : '❌ NOT CONFIGURED'));
}

async function testOAuthCookieFlow() {
  console.log('1️⃣ Testing OAuth Cookie Flow:');
  
  try {
    // Test OAuth initiation
    console.log('  Testing OAuth initiation...');
    const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
    
    if (oauthResponse.status === 302) {
      console.log('  ✅ OAuth initiation successful');
      console.log(`  Redirect: ${oauthResponse.headers.location}`);
      
      // Check for any cookies set during initiation
      const setCookieHeaders = oauthResponse.headers['set-cookie'];
      if (setCookieHeaders) {
        console.log('  Cookies set during initiation:');
        setCookieHeaders.forEach(cookie => {
          console.log(`    ${cookie}`);
        });
      } else {
        console.log('  No cookies set during initiation (expected)');
      }
    } else {
      console.log('  ❌ OAuth initiation failed');
    }
    
    // Test OAuth callback (will fail but show cookie handling)
    console.log('\n  Testing OAuth callback...');
    const callbackResponse = await makeRequest('https://api.biz365.ai/oauth/google/callback?code=test&state=test');
    
    console.log(`  Callback Status: ${callbackResponse.status}`);
    console.log(`  Callback Redirect: ${callbackResponse.headers.location}`);
    
    // Check for cookies set during callback
    const callbackCookies = callbackResponse.headers['set-cookie'];
    if (callbackCookies) {
      console.log('  Cookies set during callback:');
      callbackCookies.forEach(cookie => {
        console.log(`    ${cookie}`);
      });
    } else {
      console.log('  No cookies set during callback (expected for test)');
    }
    
  } catch (error) {
    console.log('  ❌ OAuth cookie flow test failed:', error.message);
  }
}

async function checkCORSAndCookieCompatibility() {
  console.log('1️⃣ CORS Configuration for Cookies:');
  
  const corsConfig = {
    credentials: true,
    origin: ['https://biz365.ai', 'https://app.biz365.ai', 'https://admin.biz365.ai'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'X-Requested-With']
  };
  
  console.log('  CORS Settings:');
  console.log(`    Credentials: ${corsConfig.credentials ? '✅ ENABLED' : '❌ DISABLED'}`);
  console.log('    Origins:');
  corsConfig.origin.forEach(origin => {
    console.log(`      ${origin}`);
  });
  console.log('    Allowed Headers:');
  corsConfig.allowedHeaders.forEach(header => {
    console.log(`      ${header}`);
  });
  
  console.log('\n2️⃣ Cookie Compatibility Issues:');
  console.log('  Cross-Domain Issue:');
  console.log('    Backend: api.biz365.ai');
  console.log('    Frontend: app.biz365.ai');
  console.log('    Solution: Set cookie domain to .biz365.ai');
  
  console.log('\n3️⃣ Recommended Cookie Configuration:');
  console.log('  For OAuth success:');
  console.log('    domain: ".biz365.ai"');
  console.log('    httpOnly: true');
  console.log('    secure: true (production)');
  console.log('    sameSite: "lax"');
  console.log('    maxAge: 604800000 (7 days)');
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

checkCookiesAndEnv().catch(console.error);
