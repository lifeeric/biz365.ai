const fetch = require('node-fetch');

async function testOAuthEndpoints() {
  console.log('🧪 TESTING OAUTH ENDPOINTS - PRODUCTION');
  console.log('='.repeat(50));
  
  const baseUrl = process.env.API_BASE_URL || 'https://api.biz365.ai';
  
  const endpoints = [
    {
      name: 'Health Check',
      url: `${baseUrl}/health`,
      method: 'GET'
    },
    {
      name: 'OAuth Status',
      url: `${baseUrl}/oauth/status`,
      method: 'GET'
    },
    {
      name: 'Google OAuth Initiation',
      url: `${baseUrl}/oauth/google`,
      method: 'GET'
    },
    {
      name: 'Apple OAuth Initiation',
      url: `${baseUrl}/oauth/apple`,
      method: 'GET'
    }
  ];
  
  for (const endpoint of endpoints) {
    try {
      console.log(`\nTesting ${endpoint.name}...`);
      console.log(`URL: ${endpoint.url}`);
      
      const response = await fetch(endpoint.url, {
        method: endpoint.method,
        headers: {
          'User-Agent': 'OAuth-Test-Script/1.0',
          'Accept': 'application/json'
        }
      });
      
      console.log(`Status: ${response.status} ${response.statusText}`);
      
      if (endpoint.name.includes('Initiation')) {
        // For OAuth initiation, we expect a redirect
        if (response.status === 302 || response.status === 301) {
          const location = response.headers.get('location');
          console.log(`✅ Redirect to: ${location}`);
        } else {
          console.log('⚠️  Expected redirect but got different status');
        }
      } else {
        // For other endpoints, check if response is OK
        if (response.ok) {
          try {
            const data = await response.json();
            console.log(`✅ Response: ${JSON.stringify(data, null, 2)}`);
          } catch (e) {
            const text = await response.text();
            console.log(`✅ Response: ${text}`);
          }
        } else {
          console.log(`❌ Error: ${response.statusText}`);
        }
      }
      
    } catch (error) {
      console.log(`❌ Error: ${error.message}`);
    }
  }
  
  console.log('\n✅ OAuth endpoint testing completed');
  console.log('\n🎯 NEXT STEPS:');
  console.log('1. Test Google OAuth by visiting: https://app.biz365.ai');
  console.log('2. Click "Login with Google"');
  console.log('3. Complete Google OAuth flow');
  console.log('4. Verify you can access the dashboard');
}

// Run the test
testOAuthEndpoints().catch(console.error);
