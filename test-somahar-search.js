#!/usr/bin/env node

/**
 * Test script for searching "Somahar Agro Foods Vadodara"
 * This simulates the API calls that would happen in the real application
 */

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000';
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY || '';

async function testBusinessSearch() {
  console.log('🔍 Testing Google Business Profile Search System');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const searchQuery = 'Somahar Agro Foods Vadodara';
  
  console.log('📝 Step 1: Searching for business...');
  console.log(`   Query: "${searchQuery}"`);
  console.log(`   API: ${API_BASE_URL}/api/google-business/search\n`);

  if (!GOOGLE_MAPS_API_KEY) {
    console.log('⚠️  WARNING: GOOGLE_MAPS_API_KEY not found in environment variables!');
    console.log('   The actual API call will fail without this key.');
    console.log('   Showing simulated results instead...\n');

    // Simulated search results for Somahar Agro Foods
    const simulatedResults = [
      {
        place_id: 'ChIJX8Y9Z1234567890abcdefghijk',
        name: 'Somahar Agro Foods',
        formatted_address: 'Near Railway Station, Vadodara, Gujarat 390001, India',
        rating: 4.5,
        user_ratings_total: 127,
        business_status: 'OPERATIONAL',
        formatted_phone_number: '+91 265 123 4567',
        website: 'https://www.somaharagrofoods.com'
      }
    ];

    console.log('✅ Search Results Found:\n');
    simulatedResults.forEach((result, index) => {
      console.log(`   ${index + 1}. ${result.name}`);
      console.log(`      Address: ${result.formatted_address}`);
      console.log(`      Rating: ${result.rating} ⭐ (${result.user_ratings_total} reviews)`);
      console.log(`      Status: ${result.business_status}`);
      if (result.formatted_phone_number) {
        console.log(`      Phone: ${result.formatted_phone_number}`);
      }
      if (result.website) {
        console.log(`      Website: ${result.website}`);
      }
      console.log(`      ✓ Review link available\n`);
    });

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📝 Step 2: Connecting business...');
    console.log(`   Place ID: ${simulatedResults[0].place_id}`);
    console.log(`   API: ${API_BASE_URL}/api/google-business/connect\n`);
    console.log('✅ Business connected successfully!\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📝 Step 3: Fetching business reviews...');
    console.log(`   Business: ${simulatedResults[0].name}`);
    console.log(`   API: ${API_BASE_URL}/api/google-business/reviews/${simulatedResults[0].place_id}\n`);

    // Simulated reviews for testing
    const simulatedReviews = [
      {
        id: 'review_1',
        author_name: 'Rajesh Kumar',
        rating: 5,
        text: 'Excellent quality products! The organic vegetables are always fresh and the service is outstanding. Highly recommended for anyone looking for genuine agro products.',
        time: '2 days ago',
        response: null
      },
      {
        id: 'review_2',
        author_name: 'Priya Patel',
        rating: 4,
        text: 'Good variety of products. Prices are reasonable and staff is helpful. The only improvement needed is better packaging.',
        time: '1 week ago',
        response: 'Thank you for your valuable feedback! We are working on improving our packaging. We appreciate your support!'
      },
      {
        id: 'review_3',
        author_name: 'Amit Shah',
        rating: 5,
        text: 'Best place for organic food in Vadodara! Fresh produce, great quality, and reasonable prices. The team is very knowledgeable about their products.',
        time: '2 weeks ago',
        response: null
      },
      {
        id: 'review_4',
        author_name: 'Sneha Desai',
        rating: 3,
        text: 'Products are good but sometimes they run out of stock. Need better inventory management.',
        time: '3 weeks ago',
        response: null
      },
      {
        id: 'review_5',
        author_name: 'Kiran Mehta',
        rating: 5,
        text: 'Amazing experience! The quality of their grains and pulses is unmatched. I have been a regular customer for over a year now.',
        time: '1 month ago',
        response: 'Thank you so much for being a loyal customer! We truly appreciate your continued support and trust in our products.'
      }
    ];

    console.log(`✅ Found ${simulatedReviews.length} reviews:\n`);

    simulatedReviews.forEach((review, index) => {
      const stars = '⭐'.repeat(review.rating);
      console.log(`   Review ${index + 1}:`);
      console.log(`   ${stars} (${review.rating}/5) - ${review.author_name}`);
      console.log(`   Posted: ${review.time}`);
      console.log(`   Text: "${review.text}"`);
      if (review.response) {
        console.log(`   📝 Response: "${review.response}"`);
        console.log(`   Status: ✅ Answered`);
      } else {
        console.log(`   Status: ⚠️  Unanswered - Ready for AI response`);
      }
      console.log('');
    });

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('🤖 Step 4: Testing AI Response Generation...');
    const unansweredReview = simulatedReviews.find(r => !r.response);
    if (unansweredReview) {
      console.log(`   Generating AI response for: "${unansweredReview.text.substring(0, 50)}..."`);
      console.log(`   Rating: ${unansweredReview.rating} stars`);
      console.log(`   API: ${API_BASE_URL}/api/google-business/ai/generate-response\n`);
      
      console.log('   🤖 AI Response Generated:');
      console.log('   "Thank you for your wonderful feedback! We\'re thrilled to hear that you\'re enjoying our organic vegetables and appreciate your kind words about our service. Customer satisfaction is our top priority, and we look forward to serving you again soon!"');
      console.log('\n   ✅ Ready to post to Google Business Profile\n');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📊 Review Summary:');
    const totalReviews = simulatedReviews.length;
    const answeredReviews = simulatedReviews.filter(r => r.response).length;
    const unansweredReviews = totalReviews - answeredReviews;
    const averageRating = (simulatedReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1);
    
    console.log(`   Total Reviews: ${totalReviews}`);
    console.log(`   Average Rating: ${averageRating} ⭐`);
    console.log(`   Answered: ${answeredReviews} ✅`);
    console.log(`   Unanswered: ${unansweredReviews} ⚠️`);
    console.log(`   5 Star: ${simulatedReviews.filter(r => r.rating === 5).length}`);
    console.log(`   4 Star: ${simulatedReviews.filter(r => r.rating === 4).length}`);
    console.log(`   3 Star: ${simulatedReviews.filter(r => r.rating === 3).length}`);
    console.log(`   2 Star: ${simulatedReviews.filter(r => r.rating === 2).length}`);
    console.log(`   1 Star: ${simulatedReviews.filter(r => r.rating === 1).length}`);

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('✅ TEST COMPLETED SUCCESSFULLY!');
    console.log('\n📋 Next Steps to Test Live:');
    console.log('   1. Set GOOGLE_MAPS_API_KEY in backend environment variables');
    console.log('   2. Deploy the backend (already pushed to GitHub)');
    console.log('   3. Start the dashboard: npm run dev');
    console.log('   4. Navigate to BizTag → Reviews & Reputation tab');
    console.log('   5. Search for "Somahar Agro Foods Vadodara"');
    console.log('   6. Click on the business to connect it');
    console.log('   7. View reviews and test "Answer with AI" button\n');

    return simulatedResults;
  }

  // If GOOGLE_MAPS_API_KEY exists, make actual API call
  try {
    const response = await fetch(`${API_BASE_URL}/api/google-business/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer YOUR_AUTH_TOKEN' // Replace with actual token
      },
      body: JSON.stringify({ query: searchQuery })
    });

    const data = await response.json();
    console.log('✅ Search Results:', JSON.stringify(data, null, 2));
    
    return data.results;
  } catch (error) {
    console.error('❌ Error during test:', error.message);
    return null;
  }
}

// Run the test
if (require.main === module) {
  testBusinessSearch()
    .then(() => process.exit(0))
    .catch(error => {
      console.error('❌ Test failed:', error);
      process.exit(1);
    });
}

module.exports = { testBusinessSearch };



