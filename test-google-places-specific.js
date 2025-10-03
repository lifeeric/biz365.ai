const fetch = require('node-fetch');

async function testGooglePlacesSpecific() {
  const apiKey = 'AIzaSyDYzC8MqweHd3caLPuVbnbCZEheorDFWKk';
  const query = 'somahar agro foods pvt ltd';
  
  console.log('Testing Google Places API with specific query...');
  console.log('Query:', query);
  console.log('API Key:', apiKey ? 'Configured' : 'Not configured');
  
  if (!apiKey) {
    console.error('❌ API key not configured');
    return;
  }
  
  try {
    const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=establishment&key=${apiKey}`;
    console.log('Search URL:', searchUrl.replace(apiKey, 'HIDDEN_KEY'));
    
    const response = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Cache-Control': 'max-age=0',
        'DNT': '1'
      }
    });
    
    console.log('Response status:', response.status, response.statusText);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ HTTP Error:', errorText);
      return;
    }
    
    const data = await response.json();
    console.log('Response data:', JSON.stringify(data, null, 2));
    
    if (data.status === 'OK') {
      console.log('✅ Google Places API is working!');
      console.log('Results found:', data.results.length);
      if (data.results.length > 0) {
        console.log('First result:', data.results[0]);
      }
    } else {
      console.error('❌ Google Places API error:', data.status, data.error_message);
      
      // Test with a simpler query
      console.log('\n--- Testing with simpler query ---');
      await testWithSimplerQuery();
    }
    
  } catch (error) {
    console.error('❌ Error testing Google Places API:', error.message);
  }
}

async function testWithSimplerQuery() {
  const apiKey = 'AIzaSyDYzC8MqweHd3caLPuVbnbCZEheorDFWKk';
  const query = 'restaurant';
  
  try {
    const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=establishment&key=${apiKey}`;
    console.log('Testing with query:', query);
    
    const response = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Cache-Control': 'max-age=0',
        'DNT': '1'
      }
    });
    
    const data = await response.json();
    console.log('Simple query response:', JSON.stringify(data, null, 2));
    
  } catch (error) {
    console.error('❌ Error testing simple query:', error.message);
  }
}

testGooglePlacesSpecific();
