const fetch = require('node-fetch');

async function testLocalBusinessSearch() {
  const apiUrl = 'http://localhost:3000/api/business/search';
  const query = 'somahar agro foods pvt ltd';
  
  console.log('Testing Local Business Search API...');
  console.log('Query:', query);
  console.log('API URL:', apiUrl);
  
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-token' // This will fail auth but we can see the response
      },
      body: JSON.stringify({ query })
    });
    
    console.log('Response status:', response.status, response.statusText);
    
    const data = await response.json();
    console.log('Response data:', JSON.stringify(data, null, 2));
    
    if (response.ok) {
      console.log('✅ Local Business Search API is working!');
      console.log('Results found:', data.results?.length || 0);
      if (data.results && data.results.length > 0) {
        console.log('First result:', data.results[0]);
      }
    } else {
      console.log('❌ Local Business Search API error:', data.error || data.message);
    }
    
  } catch (error) {
    console.error('❌ Error testing Local Business Search API:', error.message);
    console.log('Make sure the server is running on localhost:3000');
  }
}

testLocalBusinessSearch();
