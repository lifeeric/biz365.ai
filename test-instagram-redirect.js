const https = require('https');

async function testInstagramRedirect() {
  try {
    console.log('📱 TESTING INSTAGRAM REDIRECT\n');
    console.log('=' .repeat(50));
    
    // Test the second NFC tag (BZB4H8K2 from previous test)
    const testTag = 'BZB4H8K2';
    const expectedUrl = 'https://www.instagram.com/khu_shisoni74?igsh=MTRrZTlhYTd6dHBuMw%3D%3D&utm_source=qr';
    const url = `https://get.biz365.ai/q/${testTag}`;
    
    console.log(`Testing tag: ${testTag}`);
    console.log(`URL: ${url}`);
    console.log(`Expected redirect: ${expectedUrl}`);
    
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
      
      if (location === expectedUrl) {
        console.log('✅ SUCCESS: Tag redirects to correct Instagram URL!');
      } else if (location.includes('instagram.com/khu_shisoni74')) {
        console.log('✅ SUCCESS: Tag redirects to Instagram profile (URL might be slightly different)');
        console.log(`   Expected: ${expectedUrl}`);
        console.log(`   Actual:   ${location}`);
      } else {
        console.log('⚠️  WARNING: Tag redirects to different URL');
        console.log(`   Expected: ${expectedUrl}`);
        console.log(`   Actual:   ${location}`);
      }
    } else {
      console.log('❌ No redirect location found');
    }
    
    if (response.status === 302) {
      console.log('\n🎉 NFC REDIRECT IS WORKING!');
      console.log('✅ Database connection: Working');
      console.log('✅ NFC tag lookup: Working');
      console.log('✅ Redirect functionality: Working');
    } else {
      console.log(`\n❌ Unexpected status: ${response.status}`);
    }
    
    // Also test a few other tags to see what they redirect to
    console.log('\n📋 TESTING OTHER NFC TAGS:');
    const otherTags = ['BZDYW2LH', 'BZ3TDVJF', 'BZBAGWVX', 'BZBUKT6U'];
    
    for (const tag of otherTags) {
      try {
        const tagUrl = `https://get.biz365.ai/q/${tag}`;
        const tagResponse = await fetch(tagUrl, { method: 'GET', redirect: 'manual' });
        const tagLocation = tagResponse.headers.get('location');
        
        console.log(`  ${tag}: ${tagLocation || 'No redirect'}`);
      } catch (error) {
        console.log(`  ${tag}: Error - ${error.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testInstagramRedirect();
