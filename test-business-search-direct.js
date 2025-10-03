// Direct test of business search functionality
const { searchWithGooglePlacesAPI, searchWithFallbackMethod } = require('./dist/routes/businessSearch');

async function testBusinessSearchDirect() {
  const query = 'somahar agro foods pvt ltd';
  
  console.log('Testing Business Search directly...');
  console.log('Query:', query);
  
  // Create a mock response object
  const mockRes = {
    json: (data) => {
      console.log('✅ Response:', JSON.stringify(data, null, 2));
      return data;
    }
  };
  
  try {
    console.log('\n--- Testing Google Places API ---');
    await searchWithGooglePlacesAPI(query, mockRes);
  } catch (error) {
    console.log('❌ Google Places API failed:', error.message);
    
    console.log('\n--- Testing Fallback Method ---');
    try {
      await searchWithFallbackMethod(query, mockRes);
    } catch (fallbackError) {
      console.log('❌ Fallback method failed:', fallbackError.message);
    }
  }
}

testBusinessSearchDirect();
