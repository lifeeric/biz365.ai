const https = require('https');

async function testRedirectAPI() {
  try {
    console.log('🧪 TESTING REDIRECT API\n');
    console.log('=' .repeat(50));
    
    const testTags = ['BZB4H8K2', 'BZX2D6G0', 'BZA1G5J9'];
    
    for (const tagUid of testTags) {
      console.log(`\n📋 Testing tag: ${tagUid}`);
      
      // Test /r/:uid endpoint
      console.log(`Testing: https://api.biz365.ai/r/${tagUid}`);
      await testEndpoint(`https://api.biz365.ai/r/${tagUid}`, tagUid, 'r');
      
      // Test /q/:uid endpoint
      console.log(`Testing: https://api.biz365.ai/q/${tagUid}`);
      await testEndpoint(`https://api.biz365.ai/q/${tagUid}`, tagUid, 'q');
      
      console.log('---');
    }
    
  } catch (error) {
    console.error('❌ Error testing redirect API:', error);
  }
}

function testEndpoint(url, tagUid, endpointType) {
  return new Promise((resolve) => {
    const options = {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    };
    
    const req = https.request(url, options, (res) => {
      console.log(`  Status: ${res.statusCode}`);
      console.log(`  Headers:`, res.headers);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log(`  Response: ${data.substring(0, 200)}${data.length > 200 ? '...' : ''}`);
        
        if (res.statusCode === 302 || res.statusCode === 301) {
          const location = res.headers.location;
          console.log(`  ✅ Redirect working! Redirects to: ${location}`);
        } else if (res.statusCode === 200) {
          console.log(`  ⚠️  Status 200 - might be showing error page`);
        } else {
          console.log(`  ❌ Unexpected status: ${res.statusCode}`);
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

testRedirectAPI();
