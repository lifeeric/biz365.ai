const https = require('https');

async function testDatabaseConnection() {
  try {
    console.log('🔍 DATABASE CONNECTION TEST\n');
    console.log('=' .repeat(50));
    
    // Test if the service can connect to database
    console.log('📋 Testing NFC service database connection...');
    
    const testTag = 'BZX2D6G0'; // Known working tag
    const url = `https://get.biz365.ai/q/${testTag}`;
    
    console.log(`Testing URL: ${url}`);
    
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'manual' // Don't follow redirects, just check the response
    });
    
    console.log(`\n📊 Response Details:`);
    console.log(`Status: ${response.status}`);
    console.log(`Status Text: ${response.statusText}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    
    const responseText = await response.text();
    console.log(`\n📄 Response Body:`);
    console.log(responseText.substring(0, 500) + (responseText.length > 500 ? '...' : ''));
    
    // Analyze the response
    if (response.status === 302) {
      console.log('\n✅ SUCCESS: NFC redirect is working!');
      console.log(`Redirect URL: ${response.headers.get('location')}`);
    } else if (response.status === 500) {
      console.log('\n❌ ERROR: Server error (likely database connection issue)');
      if (responseText.includes('database') || responseText.includes('connection')) {
        console.log('🔍 Database connection error detected');
      }
    } else if (response.status === 404) {
      console.log('\n⚠️  WARNING: NFC tag not found (database connected but tag missing)');
    } else {
      console.log(`\n❓ UNKNOWN: Unexpected status ${response.status}`);
    }
    
    console.log('\n🎯 DIAGNOSIS:');
    if (response.status === 500) {
      console.log('The service is running but cannot connect to the database.');
      console.log('This suggests the DATABASE_URL environment variable is not being loaded.');
      console.log('The service might be using a different database or no database at all.');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testDatabaseConnection();
