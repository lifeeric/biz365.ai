const https = require('https');

async function checkAPIHealth() {
  try {
    console.log('🏥 CHECKING API HEALTH\n');
    console.log('=' .repeat(50));
    
    // Test health endpoint
    console.log('📋 1. Testing health endpoint...');
    await testEndpoint('https://api.biz365.ai/health', 'Health Check');
    
    // Test auth endpoint
    console.log('\n📋 2. Testing auth endpoint...');
    await testEndpoint('https://api.biz365.ai/auth/me', 'Auth Check');
    
    // Test onboarding endpoint
    console.log('\n📋 3. Testing onboarding endpoint...');
    await testEndpoint('https://api.biz365.ai/onboarding-test/step1', 'Onboarding Check');
    
    console.log('\n🎯 DIAGNOSIS:');
    console.log('If all endpoints return 404, the backend service is not running.');
    console.log('If health returns 200 but redirects return 404, there is a routing issue.');
    console.log('If some endpoints work but redirects don\'t, there is a specific redirect issue.');
    
  } catch (error) {
    console.error('❌ Error checking API health:', error);
  }
}

function testEndpoint(url, description) {
  return new Promise((resolve) => {
    const options = {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    };
    
    const req = https.request(url, options, (res) => {
      console.log(`  ${description}:`);
      console.log(`    Status: ${res.statusCode}`);
      console.log(`    Content-Type: ${res.headers['content-type'] || 'N/A'}`);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log(`    Response: ${data.substring(0, 100)}${data.length > 100 ? '...' : ''}`);
        
        if (res.statusCode === 200) {
          console.log(`    ✅ ${description} is working`);
        } else if (res.statusCode === 404) {
          console.log(`    ❌ ${description} not found (404)`);
        } else {
          console.log(`    ⚠️  ${description} returned ${res.statusCode}`);
        }
        
        resolve();
      });
    });
    
    req.on('error', (error) => {
      console.log(`  ${description}:`);
      console.log(`    ❌ Request error: ${error.message}`);
      resolve();
    });
    
    req.setTimeout(10000, () => {
      console.log(`  ${description}:`);
      console.log(`    ❌ Request timeout`);
      req.destroy();
      resolve();
    });
    
    req.end();
  });
}

checkAPIHealth();
