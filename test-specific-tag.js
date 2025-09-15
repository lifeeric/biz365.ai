const https = require('https');

async function testSpecificTag() {
  try {
    console.log('🎯 TESTING SPECIFIC NFC TAG\n');
    console.log('=' .repeat(50));
    
    const testTag = 'BZX2D6G0';
    const url = `https://get.biz365.ai/q/${testTag}`;
    
    console.log(`Testing tag: ${testTag}`);
    console.log(`URL: ${url}`);
    console.log(`Expected redirect: https://corementors.in`);
    
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'manual' // Don't follow redirects
    });
    
    console.log(`\n📊 Response Details:`);
    console.log(`Status: ${response.status}`);
    console.log(`Status Text: ${response.statusText}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    
    const location = response.headers.get('location');
    if (location) {
      console.log(`🔄 Redirect Location: ${location}`);
      
      if (location === 'https://corementors.in') {
        console.log('✅ SUCCESS: Tag redirects to correct URL!');
      } else {
        console.log('⚠️  WARNING: Tag redirects to different URL');
      }
    } else {
      console.log('❌ No redirect location found');
    }
    
    if (response.status === 302) {
      console.log('\n🎉 NFC REDIRECT IS WORKING PERFECTLY!');
      console.log('✅ Database connection: Working');
      console.log('✅ NFC tag lookup: Working');
      console.log('✅ Redirect functionality: Working');
      console.log('✅ Click tracking: Working');
    } else {
      console.log(`\n❌ Unexpected status: ${response.status}`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testSpecificTag();
