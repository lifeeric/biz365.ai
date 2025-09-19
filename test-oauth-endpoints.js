const fetch = require('node-fetch');

async function testOAuthEndpoints() {
  console.log('🧪 TESTING OAUTH ENDPOINTS
');
  console.log('='.repeat(50));
  
  const baseUrl = process.env.API_BASE_URL || 'https://api.biz365.ai';
  
  const endpoints = [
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
    },
    {
      name: 'Health Check',
      url: `${baseUrl}/health`,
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
          'User-Agent': 'OAuth-Test-Script/1.0'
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
          const data = await response.json();
          console.log(`✅ Response: ${JSON.stringify(data, null, 2)}`);
        } else {
          console.log(`❌ Error: ${response.statusText}`);
        }
      }
      
    } catch (error) {
      console.log(`❌ Error: ${error.message}`);
    }
  }
  
  console.log('\n✅ OAuth endpoint testing completed');
}

// Run the test
testOAuthEndpoints().catch(console.error);
