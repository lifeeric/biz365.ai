const fetch = require('node-fetch');
require('dotenv').config();

async function testOAuthInitiationDetailed() {
  console.log('🧪 Testing OAuth initiation with detailed error checking...\n');
  
  try {
    // Test OAuth initiation
    console.log('1️⃣ Initiating OAuth...');
    const initResponse = await fetch('https://api.biz365.ai/oauth/google?context=login', {
      method: 'GET',
      redirect: 'manual'
    });
    
    console.log(`   Status: ${initResponse.status}`);
    console.log(`   Status Text: ${initResponse.statusText}`);
    
    if (initResponse.status === 302) {
      const location = initResponse.headers.get('location');
      console.log(`   Location: ${location}`);
      
      if (location && location.startsWith('https://accounts.google.com/o/oauth2/v2/auth')) {
        console.log('   ✅ Redirect to Google OAuth successful');
        
        const stateMatch = location.match(/state=([^&]+)/);
        if (stateMatch) {
          const state = stateMatch[1];
          console.log(`   ✅ State extracted: ${state.substring(0, 10)}...`);
        } else {
          console.log('   ❌ Could not extract state from OAuth URL');
        }
      } else {
        console.log('   ❌ Unexpected redirect location');
      }
    } else if (initResponse.status === 500) {
      console.log('   ❌ Server error during OAuth initiation');
      const errorText = await initResponse.text();
      console.log(`   Error response: ${errorText}`);
    } else if (initResponse.status === 400) {
      console.log('   ❌ Bad request during OAuth initiation');
      const errorText = await initResponse.text();
      console.log(`   Error response: ${errorText}`);
    } else {
      console.log(`   ❌ Unexpected status: ${initResponse.status}`);
      const responseText = await initResponse.text();
      console.log(`   Response: ${responseText}`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testOAuthInitiationDetailed();
