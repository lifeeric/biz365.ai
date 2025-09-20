/**
 * Test the /nfc/tags/user endpoint
 */

const fetch = require('node-fetch');

async function testNfcTagsUserEndpoint() {
  console.log('🔍 Testing /nfc/tags/user endpoint...\n');
  
  const baseUrl = 'https://api.biz365.ai';
  
  try {
    // First, login to get a token
    console.log('1️⃣ Logging in to get auth token...');
    
    const loginResponse = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'admin@biz365.ai',
        password: 'admin123'
      })
    });
    
    const loginData = await loginResponse.json();
    
    if (!loginResponse.ok || !loginData.token) {
      console.log('❌ Login failed:', loginData);
      return;
    }
    
    console.log('✅ Login successful');
    console.log('Token preview:', loginData.token.substring(0, 50) + '...');
    
    // Test the /nfc/tags/user endpoint
    console.log('\n2️⃣ Testing /nfc/tags/user endpoint...');
    
    const nfcResponse = await fetch(`${baseUrl}/nfc/tags/user`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${loginData.token}`,
        'Content-Type': 'application/json',
      }
    });
    
    console.log('Response status:', nfcResponse.status);
    
    const nfcData = await nfcResponse.json();
    console.log('Response data:', JSON.stringify(nfcData, null, 2));
    
    if (nfcResponse.ok) {
      console.log('✅ /nfc/tags/user endpoint working correctly');
      if (nfcData.data && Array.isArray(nfcData.data)) {
        console.log(`✅ Found ${nfcData.data.length} BizTags for user`);
      }
    } else {
      console.log('❌ /nfc/tags/user endpoint failed:', nfcData);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testNfcTagsUserEndpoint().catch(console.error);
