const https = require('https');

async function testSimpleRedirect() {
  try {
    console.log('🧪 TESTING SIMPLE REDIRECT\n');
    console.log('=' .repeat(50));
    
    // Test if we can reach the API at all
    console.log('📋 1. Testing API connectivity...');
    await testEndpoint('https://api.biz365.ai/health', 'Health Check');
    
    // Test a simple redirect that should work
    console.log('\n📋 2. Testing simple redirect...');
    await testEndpoint('https://api.biz365.ai/r/test', 'Simple Redirect Test');
    
    // Test the actual NFC tag
    console.log('\n📋 3. Testing NFC tag redirect...');
    await testEndpoint('https://api.biz365.ai/r/BZB4H8K2', 'NFC Tag Redirect');
    
    // Test alternative route
    console.log('\n📋 4. Testing alternative route...');
    await testEndpoint('https://api.biz365.ai/q/BZB4H8K2', 'Alternative Route');
    
    console.log('\n🎯 ANALYSIS:');
    console.log('If all return 404, the redirect routes are not deployed.');
    console.log('If some work but NFC tags don\'t, there is a database connection issue.');
    console.log('If health works but redirects don\'t, there is a routing issue.');
    
  } catch (error) {
    console.error('❌ Error testing simple redirect:', error);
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
      
      if (res.statusCode === 302 || res.statusCode === 301) {
        console.log(`    Redirect Location: ${res.headers.location}`);
      }
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log(`    Response: ${data.substring(0, 100)}${data.length > 100 ? '...' : ''}`);
        
        if (res.statusCode === 200) {
          console.log(`    ✅ ${description} is working`);
        } else if (res.statusCode === 302 || res.statusCode === 301) {
          console.log(`    🔄 ${description} redirects to: ${res.headers.location}`);
        } else if (res.statusCode === 404) {
          console.log(`    ❌ ${description} not found`);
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

testSimpleRedirect();
