const https = require('https');

async function testNfcService() {
  try {
    console.log('🧪 TESTING NFC SERVICE\n');
    console.log('=' .repeat(50));
    
    // Test NFC service health
    console.log('📋 1. Testing NFC service health...');
    await testEndpoint('https://get.biz365.ai/health', 'NFC Service Health');
    
    // Test NFC redirect with test tag
    console.log('\n📋 2. Testing NFC redirect with test tag...');
    await testEndpoint('https://get.biz365.ai/q/TEST123', 'Test Tag Redirect');
    
    // Test NFC redirect with real tag
    console.log('\n📋 3. Testing NFC redirect with real tag...');
    await testEndpoint('https://get.biz365.ai/q/BZB4H8K2', 'Real NFC Tag Redirect');
    
    // Test alternative route
    console.log('\n📋 4. Testing alternative route...');
    await testEndpoint('https://get.biz365.ai/BZB4H8K2', 'Alternative Route');
    
    // Test unknown tag
    console.log('\n📋 5. Testing unknown tag...');
    await testEndpoint('https://get.biz365.ai/q/UNKNOWN123', 'Unknown Tag');
    
    console.log('\n🎯 ANALYSIS:');
    console.log('If health works but redirects don\'t, the NFC service is running but has database issues.');
    console.log('If nothing works, the NFC service is not deployed or not running.');
    console.log('If redirects work, the issue is resolved!');
    
  } catch (error) {
    console.error('❌ Error testing NFC service:', error);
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
        console.log(`    Response: ${data.substring(0, 200)}${data.length > 200 ? '...' : ''}`);
        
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

testNfcService();
