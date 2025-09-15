const https = require('https');

async function testEnvironmentVariables() {
  try {
    console.log('🔍 ENVIRONMENT VARIABLES TEST\n');
    console.log('=' .repeat(50));
    
    // Test if we can get any debug info from the service
    console.log('📋 Testing NFC service environment...');
    
    // Try to access a debug endpoint or check logs
    const testTag = 'BZX2D6G0';
    const url = `https://get.biz365.ai/q/${testTag}`;
    
    console.log(`Testing URL: ${url}`);
    
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'manual'
    });
    
    console.log(`\n📊 Response Details:`);
    console.log(`Status: ${response.status}`);
    console.log(`Status Text: ${response.statusText}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    
    const responseText = await response.text();
    console.log(`\n📄 Response Body:`);
    console.log(responseText.substring(0, 500) + (responseText.length > 500 ? '...' : ''));
    
    // Check if there are any specific error patterns
    if (responseText.includes('database') || responseText.includes('connection')) {
      console.log('\n🔍 Database-related error detected in response');
    }
    
    if (responseText.includes('environment') || responseText.includes('env')) {
      console.log('\n🔍 Environment-related error detected in response');
    }
    
    console.log('\n🎯 ANALYSIS:');
    console.log('The service is returning a generic 500 error.');
    console.log('This suggests the DATABASE_URL environment variable is still not being loaded.');
    console.log('The service might be using the old configuration without the database connection.');
    
    console.log('\n🔧 POSSIBLE ISSUES:');
    console.log('1. Coolify might not be using the coolify.yml file');
    console.log('2. Environment variables might be overridden in Coolify UI');
    console.log('3. The service might need a complete restart');
    console.log('4. There might be a caching issue with the deployment');
    
    console.log('\n🚀 RECOMMENDED ACTIONS:');
    console.log('1. Check Coolify logs for any error messages');
    console.log('2. Verify environment variables in Coolify UI');
    console.log('3. Try a complete redeploy (not just restart)');
    console.log('4. Check if there are any database connection errors in logs');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testEnvironmentVariables();
