// Quick test of Unsplash API integration
require('dotenv').config();

const UNSPLASH_ACCESS_KEY = 'IVNajOUN7dG9STY2tVhg92JQOZFGsFyIkknxDDoJFwE';

async function testUnsplashAPI() {
  try {
    console.log('🎨 Testing Unsplash API Integration...');
    console.log('🔑 API Key:', UNSPLASH_ACCESS_KEY.substring(0, 10) + '...');
    
    const response = await fetch(`https://api.unsplash.com/search/photos?query=business&per_page=3&client_id=${UNSPLASH_ACCESS_KEY}`);
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }
    
    const data = await response.json();
    
    console.log('✅ Unsplash API Test Successful!');
    console.log('📊 Found', data.results.length, 'images');
    console.log('🖼️  First image:', data.results[0]?.alt_description || 'No description');
    console.log('🔗 Image URL:', data.results[0]?.urls?.regular || 'No URL');
    
    return true;
  } catch (error) {
    console.log('❌ API Test Failed:', error.message);
    return false;
  }
}

testUnsplashAPI();
