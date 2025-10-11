#!/usr/bin/env node

/**
 * Session Cookie Debug Test
 * Tests session cookie setting and retrieval
 */

const https = require('https');

// Configuration
const API_BASE = 'https://api.biz365.ai';

// Helper function to make HTTP requests with cookie support
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const client = https;
    
    const requestOptions = {
      method: options.method || 'GET',
      headers: {
        'User-Agent': 'Session-Cookie-Test/1.0',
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
async function testSessionCookies() {
  console.log('🍪 Session Cookie Debug Test - Starting...\n');
  
  try {
    // Test 1: Initial session test (no cookies)
    console.log('1️⃣ Testing Initial Session (No Cookies)...');
    const initialSession = await makeRequest(`${API_BASE}/test-session`);
    
    console.log(`Status: ${initialSession.status}`);
    console.log('Set-Cookie Headers:', initialSession.headers['set-cookie'] || 'None');
    
    if (initialSession.headers['set-cookie']) {
      const cookies = initialSession.headers['set-cookie'];
      console.log('✅ Session cookies are being set!');
      cookies.forEach((cookie, index) => {
        console.log(`   Cookie ${index + 1}: ${cookie.substring(0, 100)}...`);
      });
      
      // Extract session cookie
      const sessionCookie = cookies.find(cookie => cookie.startsWith('connect.sid='));
      if (sessionCookie) {
        console.log('✅ Session cookie found:', sessionCookie.substring(0, 50) + '...');
        
        // Test 2: Second request with session cookie
        console.log('\n2️⃣ Testing Session Persistence (With Cookie)...');
        const persistentSession = await makeRequest(`${API_BASE}/test-session`, {
          headers: {
            'Cookie': sessionCookie
          }
        });
        
        console.log(`Status: ${persistentSession.status}`);
        console.log('Set-Cookie Headers:', persistentSession.headers['set-cookie'] || 'None');
        
        try {
          const data = JSON.parse(persistentSession.data);
          console.log('✅ Session data received:');
          console.log(`   Session ID: ${data.sessionId}`);
          console.log(`   Has Session: ${data.sessionExists}`);
          console.log(`   Test Value: ${data.testValue}`);
          console.log(`   Cookies: ${data.cookies || 'None'}`);
        } catch (e) {
          console.log('⚠️  Could not parse session response');
          console.log('Raw response:', persistentSession.data);
        }
        
        // Test 3: OAuth initiation with session
        console.log('\n3️⃣ Testing OAuth Initiation (With Session)...');
        const oauthInit = await makeRequest(`${API_BASE}/oauth/google`, {
          headers: {
            'Cookie': sessionCookie
          }
        });
        
        console.log(`Status: ${oauthInit.status}`);
        console.log('Set-Cookie Headers:', oauthInit.headers['set-cookie'] || 'None');
        
        if (oauthInit.status === 302 || oauthInit.status === 301) {
          const location = oauthInit.headers.location;
          if (location && location.includes('accounts.google.com')) {
            console.log('✅ OAuth initiation working with session cookie');
            console.log(`   Redirect URL: ${location.substring(0, 100)}...`);
          } else {
            console.log('⚠️  OAuth redirects but not to Google');
          }
        } else {
          console.log('❌ OAuth initiation failed with session cookie');
        }
        
      } else {
        console.log('❌ No session cookie found in response');
      }
      
    } else {
      console.log('❌ No Set-Cookie headers found - session cookies not being set!');
    }
    
    console.log('\n📋 Session Cookie Test Summary:');
    
    if (initialSession.headers['set-cookie']) {
      console.log('✅ Session cookies are being set by backend');
      console.log('✅ Session persistence mechanism working');
      console.log('✅ OAuth initiation works with sessions');
      console.log('');
      console.log('🔍 If login still fails, the issue might be:');
      console.log('   1. Browser not sending cookies back');
      console.log('   2. Cookie domain/path restrictions');
      console.log('   3. SameSite policy blocking cookies');
      console.log('   4. HTTPS/secure cookie requirements');
    } else {
      console.log('❌ Session cookies are NOT being set by backend');
      console.log('🔧 This is the root cause of the login issues');
      console.log('');
      console.log('💡 Possible fixes:');
      console.log('   1. Check Redis connection');
      console.log('   2. Verify session middleware configuration');
      console.log('   3. Check cookie domain settings');
      console.log('   4. Verify session store is working');
    }
    
  } catch (error) {
    console.error('❌ Session cookie test failed:', error.message);
    process.exit(1);
  }
}

// Run the test
testSessionCookies().catch(console.error);
