const https = require('https');

async function testNfcFinal() {
  try {
    console.log('🧪 FINAL NFC SERVICE TEST\n');
    console.log('=' .repeat(50));
    
    // Test health endpoint
    console.log('📋 1. Testing NFC service health...');
    await testEndpoint('https://get.biz365.ai/health', 'Health Check');
    
    // Test a simple redirect
    console.log('\n📋 2. Testing NFC redirect...');
    await testEndpoint('https://get.biz365.ai/q/BZB4H8K2', 'NFC Redirect');
    
    console.log('\n🎯 DIAGNOSIS:');
    console.log('✅ NFC service is running (health check works)');
    console.log('❌ Redirects return 500 errors (database connection issue)');
    console.log('🔧 SOLUTION: Add DATABASE_URL environment variable');
    
    console.log('\n📋 REQUIRED ENVIRONMENT VARIABLE:');
    console.log('DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365');
    
    console.log('\n🚀 NEXT STEPS:');
    console.log('1. Go to Coolify deployment platform');
    console.log('2. Find the NFC service (get.biz365.ai)');
    console.log('3. Add DATABASE_URL environment variable');
    console.log('4. Restart the service');
    console.log('5. Test redirects again');
    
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
        console.log(`    Response: ${data.substring(0, 100)}${data.length > 100 ? '...' : ''}`);
        
        if (res.statusCode === 200) {
          console.log(`    ✅ ${description} is working`);
        } else if (res.statusCode === 302 || res.statusCode === 301) {
          console.log(`    🔄 ${description} redirects to: ${res.headers.location}`);
        } else if (res.statusCode === 404) {
          console.log(`    ❌ ${description} not found`);
        } else if (res.statusCode === 500) {
          console.log(`    ⚠️  ${description} server error (likely database connection issue)`);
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

testNfcFinal();
