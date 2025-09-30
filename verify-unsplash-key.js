/**
 * Verify Unsplash API Key
 * Use this script to test your Unsplash API key
 * 
 * Usage: node verify-unsplash-key.js YOUR_API_KEY_HERE
 */

const API_KEY = process.argv[2] || process.env.UNSPLASH_ACCESS_KEY;

if (!API_KEY) {
  console.log('❌ No API key provided');
  console.log('Usage: node verify-unsplash-key.js YOUR_API_KEY_HERE');
  console.log('Or set UNSPLASH_ACCESS_KEY environment variable');
  process.exit(1);
}

async function verifyUnsplashKey() {
  console.log('🔍 Verifying Unsplash API Key...');
  console.log('Key:', API_KEY.substring(0, 10) + '...');
  
  try {
    const response = await fetch('https://api.unsplash.com/search/photos?query=test&page=1&per_page=1', {
      headers: {
        'Authorization': `Client-ID ${API_KEY}`,
        'Accept-Version': 'v1'
      }
    });

    if (response.ok) {
      const data = await response.json();
      console.log('✅ API Key is VALID!');
      console.log('✅ Unsplash API is working');
      console.log('✅ Search functionality available');
      console.log('📸 Test search returned:', data.total, 'photos');
      
      if (data.results.length > 0) {
        console.log('✅ Photo data structure is correct');
        console.log('Sample photo:', {
          id: data.results[0].id,
          width: data.results[0].width,
          height: data.results[0].height,
          user: data.results[0].user.name
        });
      }
      
      console.log('\n🎉 Your Unsplash integration is ready to use!');
      console.log('📝 Update your environment file with this key:');
      console.log(`UNSPLASH_ACCESS_KEY=${API_KEY}`);
      
    } else {
      const error = await response.text();
      console.log('❌ API Key is INVALID');
      console.log('Status:', response.status);
      console.log('Error:', error);
      console.log('\n🔧 Please get a new API key from: https://unsplash.com/developers');
    }
    
  } catch (error) {
    console.log('❌ Network error:', error.message);
    console.log('🔧 Check your internet connection and try again');
  }
}

verifyUnsplashKey();
