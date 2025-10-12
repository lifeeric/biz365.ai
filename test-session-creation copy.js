const fetch = require('node-fetch');

async function testSessionCreation() {
  console.log('🔍 Testing Session Creation...\n');
  
  try {
    // Test with credentials to see if session cookie gets set
    console.log('1️⃣ Testing OAuth initiation with credentials...');
    const initResponse = await fetch('https://api.biz365.ai/oauth/google?context=login', {
      method: 'GET',
      redirect: 'manual',
      credentials: 'include' // Include cookies
    });
    
    console.log(`   Status: ${initResponse.status}`);
    
    // Check for session cookie
    const setCookieHeader = initResponse.headers.get('set-cookie');
    console.log(`   Set-Cookie header: ${setCookieHeader || 'None'}`);
    
    if (setCookieHeader) {
      console.log('   ✅ Session cookie is being set');
      
      // Extract session ID from cookie
      const sessionMatch = setCookieHeader.match(/connect\.sid=([^;]+)/);
      if (sessionMatch) {
        console.log(`   ✅ Session ID: ${sessionMatch[1].substring(0, 20)}...`);
      }
    } else {
      console.log('   ❌ No session cookie being set - this is the problem!');
    }
    
    // Test Redis connection
    console.log('\n2️⃣ Testing Redis connection...');
    try {
      const redisTestResponse = await fetch('https://api.biz365.ai/health', {
        method: 'GET'
      });
      
      if (redisTestResponse.ok) {
        const healthData = await redisTestResponse.json();
        console.log(`   ✅ Health check response: ${JSON.stringify(healthData)}`);
        
        if (healthData.redis && healthData.redis.status === 'connected') {
          console.log('   ✅ Redis is connected');
        } else {
          console.log('   ❌ Redis connection issue');
        }
      }
    } catch (error) {
      console.log(`   ❌ Health check failed: ${error.message}`);
    }
    
    // Test session store directly
    console.log('\n3️⃣ Testing session store configuration...');
    const sessionTestResponse = await fetch('https://api.biz365.ai/oauth/google?context=login', {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1'
      }
    });
    
    console.log(`   Status: ${sessionTestResponse.status}`);
    const sessionCookie = sessionTestResponse.headers.get('set-cookie');
    console.log(`   Session cookie: ${sessionCookie || 'None'}`);
    
    if (!sessionCookie) {
      console.log('\n🚨 DIAGNOSIS: Session cookie is not being set!');
      console.log('   This means:');
      console.log('   1. Session middleware is not working');
      console.log('   2. Redis connection is failing');
      console.log('   3. Session store configuration is incorrect');
      console.log('\n🔧 SOLUTION: Check Redis connection and session middleware');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testSessionCreation();
