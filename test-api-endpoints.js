#!/usr/bin/env node

/**
 * Test script to verify the Google Business API endpoints are working
 */

const API_BASE_URL = process.env.API_URL || 'https://api.biz365.ai';

async function testEndpoint(endpoint, method = 'GET', body = null) {
  console.log(`\n🔍 Testing ${method} ${API_BASE_URL}${endpoint}`);
  
  try {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        // Add a test token - in real usage this would be a valid JWT
        'Authorization': 'Bearer test-token'
      }
    };
    
    if (body) {
      options.body = JSON.stringify(body);
    }
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
    
    console.log(`   Status: ${response.status} ${response.statusText}`);
    
    if (response.status === 401) {
      console.log('   ✅ Endpoint exists but requires authentication (expected)');
    } else if (response.status === 404) {
      console.log('   ❌ Endpoint not found - this is the problem!');
    } else {
      console.log('   ⚠️  Unexpected response');
    }
    
    const responseText = await response.text();
    if (responseText) {
      console.log(`   Response: ${responseText.substring(0, 200)}...`);
    }
    
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
  }
}

async function runTests() {
  console.log('🧪 Testing Google Business API Endpoints');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  // Test the search endpoint
  await testEndpoint('/api/google-business/search', 'POST', { query: 'test' });
  
  // Test the connect endpoint  
  await testEndpoint('/api/google-business/connect', 'POST', { placeId: 'test123' });
  
  // Test the reviews endpoint
  await testEndpoint('/api/google-business/reviews/test-business', 'GET');
  
  // Test the AI endpoint
  await testEndpoint('/api/google-business/ai/generate-response', 'POST', { 
    reviewText: 'test review', 
    rating: 5 
  });
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Expected Results:');
  console.log('   - All endpoints should return 401 (Unauthorized)');
  console.log('   - If any return 404, that endpoint is not deployed');
  console.log('   - If you see 404 for /search, the backend deployment failed');
}

if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = { testEndpoint };


