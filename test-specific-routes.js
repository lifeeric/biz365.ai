const https = require('https');

async function testSpecificRoutes() {
  try {
    console.log('🧪 TESTING SPECIFIC ROUTES\n');
    console.log('=' .repeat(50));
    
    const routes = [
      { url: 'https://api.biz365.ai/health', name: 'Health' },
      { url: 'https://api.biz365.ai/auth/me', name: 'Auth' },
      { url: 'https://api.biz365.ai/onboarding-test/step1', name: 'Onboarding Test' },
      { url: 'https://api.biz365.ai/r/BZB4H8K2', name: 'Redirect /r/:uid' },
      { url: 'https://api.biz365.ai/q/BZB4H8K2', name: 'Redirect /q/:uid' },
      { url: 'https://api.biz365.ai/', name: 'Root' },
      { url: 'https://api.biz365.ai/unknown', name: 'Unknown Route' }
    ];
    
    for (const route of routes) {
      console.log(`\n📋 Testing: ${route.name}`);
      console.log(`URL: ${route.url}`);
      await testRoute(route.url, route.name);
    }
    
    console.log('\n🎯 ANALYSIS:');
    console.log('1. Health (200) - Service is running');
    console.log('2. Auth (401) - Route exists, needs authentication');
    console.log('3. Onboarding Test (404) - Route not found');
    console.log('4. Redirect routes (404) - Routes not found');
    console.log('5. Root (?) - Check if redirect is mounted at root');
    
    console.log('\n🔧 LIKELY ISSUE:');
    console.log('The redirect routes might not be properly mounted or deployed.');
    console.log('Check if the redirect router is correctly imported and mounted in server.ts');
    
  } catch (error) {
    console.error('❌ Error testing specific routes:', error);
  }
}

function testRoute(url, name) {
  return new Promise((resolve) => {
    const options = {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    };
    
    const req = https.request(url, options, (res) => {
      console.log(`  Status: ${res.statusCode}`);
      console.log(`  Content-Type: ${res.headers['content-type'] || 'N/A'}`);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log(`  Response: ${data.substring(0, 150)}${data.length > 150 ? '...' : ''}`);
        
        if (res.statusCode === 200) {
          console.log(`  ✅ ${name} is working`);
        } else if (res.statusCode === 302 || res.statusCode === 301) {
          console.log(`  🔄 ${name} redirects to: ${res.headers.location}`);
        } else if (res.statusCode === 404) {
          console.log(`  ❌ ${name} not found`);
        } else {
          console.log(`  ⚠️  ${name} returned ${res.statusCode}`);
        }
        
        resolve();
      });
    });
    
    req.on('error', (error) => {
      console.log(`  ❌ Request error: ${error.message}`);
      resolve();
    });
    
    req.setTimeout(10000, () => {
      console.log(`  ❌ Request timeout`);
      req.destroy();
      resolve();
    });
    
    req.end();
  });
}

testSpecificRoutes();
