const https = require('https');

async function testTestTag() {
  try {
    console.log('🧪 TESTING TEST TAG\n');
    console.log('=' .repeat(50));
    
    // Test the test tag we just created
    console.log('📋 Testing test tag: TEST123');
    await testEndpoint('https://api.biz365.ai/r/TEST123', 'Test Tag Redirect');
    
    // Test the original NFC tag
    console.log('\n📋 Testing original NFC tag: BZB4H8K2');
    await testEndpoint('https://api.biz365.ai/r/BZB4H8K2', 'Original NFC Tag');
    
    // Test alternative route
    console.log('\n📋 Testing alternative route: /q/TEST123');
    await testEndpoint('https://api.biz365.ai/q/TEST123', 'Test Tag Alternative Route');
    
    console.log('\n🎯 ANALYSIS:');
    console.log('If test tag works but original doesn\'t, there is a data issue.');
    console.log('If neither works, the API is not connected to the database.');
    console.log('If both work, the issue was temporary.');
    
  } catch (error) {
    console.error('❌ Error testing test tag:', error);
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

testTestTag();
