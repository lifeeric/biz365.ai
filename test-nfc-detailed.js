const https = require('https');

async function testNfcDetailed() {
  try {
    console.log('🧪 DETAILED NFC SERVICE TEST\n');
    console.log('=' .repeat(50));
    
    // Test multiple NFC tags to see the pattern
    const testTags = [
      'BZB4H8K2',
      'BZX2D6G0', 
      'BZA1G5J9',
      'TEST123'
    ];
    
    for (const tag of testTags) {
      console.log(`\n📋 Testing NFC tag: ${tag}`);
      await testEndpoint(`https://get.biz365.ai/q/${tag}`, `Tag ${tag}`);
    }
    
    console.log('\n🎯 ANALYSIS:');
    console.log('If all tags return 500 errors, the service needs to be restarted.');
    console.log('If some tags work and others don\'t, there might be a data issue.');
    console.log('If tags return 404 instead of 500, the database connection is working.');
    
    console.log('\n🔧 LIKELY ISSUES:');
    console.log('1. Service needs restart to pick up new environment variables');
    console.log('2. Database connection might be failing');
    console.log('3. Database schema might not match what the service expects');
    
    console.log('\n🚀 RECOMMENDED ACTIONS:');
    console.log('1. Restart the NFC service in Coolify');
    console.log('2. Wait 2-3 minutes for full startup');
    console.log('3. Check the logs for any database connection errors');
    console.log('4. Test the redirects again');
    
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
        console.log(`    Response: ${data.substring(0, 150)}${data.length > 150 ? '...' : ''}`);
        
        if (res.statusCode === 200) {
          console.log(`    ✅ ${description} is working`);
        } else if (res.statusCode === 302 || res.statusCode === 301) {
          console.log(`    🔄 ${description} redirects to: ${res.headers.location}`);
        } else if (res.statusCode === 404) {
          console.log(`    ❌ ${description} not found`);
        } else if (res.statusCode === 500) {
          console.log(`    ⚠️  ${description} server error`);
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

testNfcDetailed();
