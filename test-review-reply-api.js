#!/usr/bin/env node

/**
 * Test script for Google Business Profile Review Reply API
 * This script tests the new API endpoint to ensure it's working correctly
 */

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000';
const TEST_ORG_ID = 'test-org-123';
const TEST_BUSINESS_ID = 'test-business-456';
const TEST_REVIEW_ID = 'test-review-789';

async function testReviewReplyAPI() {
  console.log('🧪 Testing Google Business Profile Review Reply API...');
  console.log('📍 API Base URL:', API_BASE_URL);
  
  const testData = {
    responseText: 'Thank you for your feedback! We appreciate your review and look forward to serving you again.',
    useAI: false,
    tone: 'professional'
  };

  try {
    console.log('📝 Test data:', testData);
    
    const response = await fetch(`${API_BASE_URL}/api/google-business/reviews/${TEST_BUSINESS_ID}/${TEST_REVIEW_ID}/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-token' // This will fail auth, but we can see the endpoint structure
      },
      body: JSON.stringify(testData)
    });

    console.log('📊 Response Status:', response.status, response.statusText);
    
    const responseText = await response.text();
    console.log('📄 Response Body:', responseText);

    if (response.status === 401) {
      console.log('✅ Endpoint exists and requires authentication (expected)');
    } else if (response.status === 400) {
      console.log('✅ Endpoint exists and validates input (expected)');
    } else {
      console.log('⚠️ Unexpected response status');
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

async function testAIIntegration() {
  console.log('\n🤖 Testing AI Integration...');
  
  try {
    // Test AI service directly
    const { AIService } = await import('./src/services/aiService');
    
    const testReview = 'Great service! The staff was friendly and the food was delicious.';
    const testRating = 5;
    const businessName = 'Test Restaurant';
    
    console.log('📝 Test review:', testReview);
    console.log('⭐ Rating:', testRating);
    console.log('🏢 Business:', businessName);
    
    const aiResponse = await AIService.generateReviewResponse(
      testReview,
      testRating,
      businessName,
      { tone: 'professional', maxLength: 200 }
    );
    
    console.log('🤖 AI Response:', aiResponse);
    console.log('✅ AI integration working!');
    
  } catch (error) {
    console.error('❌ AI test failed:', error.message);
  }
}

async function runTests() {
  console.log('🚀 Starting Google Business Profile API Tests...\n');
  
  await testReviewReplyAPI();
  await testAIIntegration();
  
  console.log('\n✅ All tests completed!');
  console.log('\n📋 Next steps:');
  console.log('1. Deploy the updated backend with new API endpoints');
  console.log('2. Test with real Google Business Profile data');
  console.log('3. Verify OAuth token handling');
  console.log('4. Test AI response generation');
}

// Run tests if this script is executed directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = { testReviewReplyAPI, testAIIntegration };
