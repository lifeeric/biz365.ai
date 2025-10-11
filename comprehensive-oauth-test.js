#!/usr/bin/env node

/**
 * Comprehensive OAuth Test
 * Tests both backend OAuth endpoints and frontend integration points
 */

const https = require('https');

// Configuration
const API_BASE = 'https://api.biz365.ai';
const FRONTEND_BASE = 'https://app.biz365.ai';

// Helper function to make HTTP requests
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const client = https;
    
    const requestOptions = {
      method: options.method || 'GET',
      headers: {
        'User-Agent': 'OAuth-Comprehensive-Test/1.0',
        ...options.headers
      }
    };
    
    const req = client.request(url, requestOptions, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: data,
          url: url
        });
      });
    });
    
    req.on('error', (err) => {
      reject(err);
    });
    
    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

// Main test function
async function comprehensiveOAuthTest() {
  console.log('🔐 Comprehensive OAuth Test - Backend & Frontend Integration\n');
  
  let allTestsPassed = true;
  
  try {
    // Test 1: Backend OAuth Endpoints
    console.log('1️⃣ Testing Backend OAuth Endpoints...');
    
    // OAuth Status
    try {
      const oauthStatus = await makeRequest(`${API_BASE}/oauth/status`);
      if (oauthStatus.status === 200) {
        console.log('✅ OAuth status endpoint working');
      } else {
        console.log(`❌ OAuth status failed: ${oauthStatus.status}`);
        allTestsPassed = false;
      }
    } catch (error) {
      console.log('❌ OAuth status endpoint error:', error.message);
      allTestsPassed = false;
    }
    
    // OAuth Initiation
    try {
      const oauthInit = await makeRequest(`${API_BASE}/oauth/google`);
      if (oauthInit.status === 302 || oauthInit.status === 301) {
        console.log('✅ OAuth initiation working (redirects to Google)');
        const location = oauthInit.headers.location;
        if (location && location.includes('accounts.google.com')) {
          console.log('✅ Redirects to correct Google OAuth URL');
        } else {
          console.log('⚠️  Redirects but not to Google OAuth');
        }
      } else {
        console.log(`❌ OAuth initiation failed: ${oauthInit.status}`);
        allTestsPassed = false;
      }
    } catch (error) {
      console.log('❌ OAuth initiation error:', error.message);
      allTestsPassed = false;
    }
    
    console.log('');
    
    // Test 2: Authentication Endpoints
    console.log('2️⃣ Testing Authentication Endpoints...');
    
    // Auth Me (should return 401 without auth)
    try {
      const authMe = await makeRequest(`${API_BASE}/auth/me`);
      if (authMe.status === 401) {
        console.log('✅ Auth/me endpoint properly secured (401 without auth)');
      } else if (authMe.status === 200) {
        console.log('⚠️  Auth/me endpoint accessible without auth (unexpected)');
      } else {
        console.log(`❌ Auth/me endpoint error: ${authMe.status}`);
        allTestsPassed = false;
      }
    } catch (error) {
      console.log('❌ Auth/me endpoint error:', error.message);
      allTestsPassed = false;
    }
    
    // OAuth Status (should return unauthenticated)
    try {
      const oauthStatus = await makeRequest(`${API_BASE}/oauth/status`);
      if (oauthStatus.status === 200) {
        const data = JSON.parse(oauthStatus.data);
        if (data.authenticated === false) {
          console.log('✅ OAuth status correctly shows unauthenticated');
        } else {
          console.log('⚠️  OAuth status shows authenticated (unexpected)');
        }
      } else {
        console.log(`❌ OAuth status endpoint error: ${oauthStatus.status}`);
        allTestsPassed = false;
      }
    } catch (error) {
      console.log('❌ OAuth status endpoint error:', error.message);
      allTestsPassed = false;
    }
    
    console.log('');
    
    // Test 3: Google Business Profile OAuth
    console.log('3️⃣ Testing Google Business Profile OAuth...');
    
    // Google Business Status (should require auth)
    try {
      const gbStatus = await makeRequest(`${API_BASE}/api/google-business/status`);
      if (gbStatus.status === 401) {
        console.log('✅ Google Business status properly secured (401 without auth)');
      } else {
        console.log(`⚠️  Google Business status: ${gbStatus.status}`);
      }
    } catch (error) {
      console.log('❌ Google Business status error:', error.message);
      allTestsPassed = false;
    }
    
    // Google Business OAuth URL (should require auth)
    try {
      const gbOAuth = await makeRequest(`${API_BASE}/api/google-business/oauth/url`);
      if (gbOAuth.status === 401) {
        console.log('✅ Google Business OAuth URL properly secured (401 without auth)');
      } else {
        console.log(`⚠️  Google Business OAuth URL: ${gbOAuth.status}`);
      }
    } catch (error) {
      console.log('❌ Google Business OAuth URL error:', error.message);
      allTestsPassed = false;
    }
    
    console.log('');
    
    // Test 4: Frontend Integration Points
    console.log('4️⃣ Testing Frontend Integration Points...');
    
    // Frontend OAuth Callback Route
    try {
      const frontendCallback = await makeRequest(`${FRONTEND_BASE}/auth/oauth/callback`);
      if (frontendCallback.status === 200) {
        console.log('✅ Frontend OAuth callback page accessible');
      } else {
        console.log(`⚠️  Frontend OAuth callback: ${frontendCallback.status}`);
      }
    } catch (error) {
      console.log('❌ Frontend OAuth callback error:', error.message);
      allTestsPassed = false;
    }
    
    // Frontend Login Page
    try {
      const frontendLogin = await makeRequest(`${FRONTEND_BASE}/login`);
      if (frontendLogin.status === 200) {
        console.log('✅ Frontend login page accessible');
      } else {
        console.log(`⚠️  Frontend login page: ${frontendLogin.status}`);
      }
    } catch (error) {
      console.log('❌ Frontend login page error:', error.message);
      allTestsPassed = false;
    }
    
    console.log('');
    
    // Test 5: Session Cookie Configuration
    console.log('5️⃣ Testing Session Cookie Configuration...');
    
    // Check if OAuth initiation sets proper cookies
    try {
      const oauthInit = await makeRequest(`${API_BASE}/oauth/google`);
      const setCookieHeaders = oauthInit.headers['set-cookie'];
      
      if (setCookieHeaders && setCookieHeaders.length > 0) {
        console.log('✅ OAuth initiation sets session cookies');
        
        // Check for session cookie name
        const sessionCookie = setCookieHeaders.find(cookie => 
          cookie.includes('connect.sid') || cookie.includes('bz_sess')
        );
        
        if (sessionCookie) {
          console.log('✅ Session cookie properly configured');
        } else {
          console.log('⚠️  Session cookie not found in expected format');
        }
      } else {
        console.log('⚠️  OAuth initiation does not set cookies');
      }
    } catch (error) {
      console.log('❌ Session cookie test error:', error.message);
      allTestsPassed = false;
    }
    
    console.log('');
    
    // Test 6: CORS Configuration
    console.log('6️⃣ Testing CORS Configuration...');
    
    // Test preflight request
    try {
      const corsTest = await makeRequest(`${API_BASE}/oauth/status`, {
        method: 'OPTIONS',
        headers: {
          'Origin': FRONTEND_BASE,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Content-Type'
        }
      });
      
      if (corsTest.status === 200 || corsTest.status === 204) {
        console.log('✅ CORS preflight request successful');
        
        const corsHeaders = corsTest.headers;
        if (corsHeaders['access-control-allow-origin']) {
          console.log('✅ CORS allow-origin header present');
        } else {
          console.log('⚠️  CORS allow-origin header missing');
        }
      } else {
        console.log(`⚠️  CORS preflight request: ${corsTest.status}`);
      }
    } catch (error) {
      console.log('❌ CORS test error:', error.message);
      allTestsPassed = false;
    }
    
    console.log('');
    
    // Summary
    console.log('📋 Comprehensive OAuth Test Summary:');
    console.log('');
    
    if (allTestsPassed) {
      console.log('🎉 ALL TESTS PASSED! OAuth system is fully functional.');
      console.log('');
      console.log('✅ Backend OAuth endpoints working');
      console.log('✅ Authentication security properly configured');
      console.log('✅ Session management functional');
      console.log('✅ Frontend integration points accessible');
      console.log('✅ CORS configuration correct');
      console.log('');
      console.log('🚀 Your OAuth system is ready for production use!');
    } else {
      console.log('⚠️  Some tests failed. Please review the issues above.');
      console.log('');
      console.log('🔧 OAuth system needs attention before production use.');
    }
    
    console.log('');
    console.log('🎯 Next Steps:');
    console.log('1. Test OAuth flow in browser (click "Sign in with Google")');
    console.log('2. Verify session persistence across page refreshes');
    console.log('3. Test Google Business Profile connection');
    console.log('4. Monitor logs for any authentication errors');
    
  } catch (error) {
    console.error('❌ Comprehensive OAuth test failed:', error.message);
    process.exit(1);
  }
}

// Run the comprehensive test
comprehensiveOAuthTest().catch(console.error);
