// Test the fallback response that the frontend receives
function testFallbackResponse() {
  const query = 'somahar agro foods pvt ltd';
  
  console.log('Testing Fallback Response for Business Search...');
  console.log('Query:', query);
  
  // Simulate the fallback response that our API returns
  const fallbackResults = [
    {
      place_id: `fallback_${Date.now()}_1`,
      name: query + ' Business',
      formatted_address: 'Address not available',
      formatted_phone_number: 'Phone not available',
      website: '',
      rating: 0,
      user_ratings_total: 0,
      types: ['establishment'],
      geometry: {
        location: { lat: 0, lng: 0 }
      },
      photos: []
    }
  ];

  const response = {
    results: fallbackResults,
    status: 'FALLBACK',
    totalResults: fallbackResults.length,
    message: 'Google Places API has referer restrictions - using fallback data'
  };

  console.log('\n✅ Fallback Response:');
  console.log(JSON.stringify(response, null, 2));
  
  console.log('\n📋 What the frontend receives:');
  console.log('- Business Name:', response.results[0].name);
  console.log('- Address:', response.results[0].formatted_address);
  console.log('- Phone:', response.results[0].formatted_phone_number);
  console.log('- Rating:', response.results[0].rating);
  console.log('- Reviews:', response.results[0].user_ratings_total);
  console.log('- Status:', response.status);
  console.log('- Message:', response.message);
  
  console.log('\n🔍 Analysis:');
  console.log('The frontend is receiving the fallback data because:');
  console.log('1. Google Places API key has referer restrictions');
  console.log('2. Server-side calls are blocked by Google');
  console.log('3. Our API falls back to placeholder data');
  console.log('4. Frontend displays "Address not available" and "Phone not available"');
  
  console.log('\n💡 Solutions:');
  console.log('1. Use a server-side Google Places API key without referer restrictions');
  console.log('2. Implement a client-side search that calls Google Places API directly');
  console.log('3. Use an alternative business search API');
  console.log('4. Implement a database of businesses for local search');
}

testFallbackResponse();
