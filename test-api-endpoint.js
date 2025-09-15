const https = require('https');

async function testAPIEndpoint() {
  try {
    console.log('🧪 TESTING API ENDPOINT\n');
    console.log('=' .repeat(50));
    
    const testData = {
      businessType: 'SaaS',
      teamSize: '10-50',
      annualRevenue: '10000-50000',
      targetAudience: 'B2B',
      businessGoals: ['Increase Sales'],
      currentMarketing: ['Social Media', 'Email Marketing'],
      monthlyBudget: '1000-5000',
      experience: 'Intermediate',
      email: 'user@biz365.ai'
    };
    
    const postData = JSON.stringify(testData);
    
    const options = {
      hostname: 'api.biz365.ai',
      port: 443,
      path: '/onboarding-test/step2',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    
    console.log('📋 Testing API endpoint:');
    console.log(`URL: https://${options.hostname}${options.path}`);
    console.log(`Method: ${options.method}`);
    console.log(`Data: ${postData}`);
    
    const req = https.request(options, (res) => {
      console.log(`\n📋 Response Status: ${res.statusCode}`);
      console.log(`Response Headers:`, res.headers);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('\n📋 Response Body:');
        try {
          const jsonData = JSON.parse(data);
          console.log(JSON.stringify(jsonData, null, 2));
          
          if (res.statusCode === 200) {
            console.log('\n✅ API endpoint is working correctly!');
          } else {
            console.log('\n❌ API endpoint returned an error');
          }
        } catch (error) {
          console.log('Raw response:', data);
          console.log('\n❌ Failed to parse JSON response');
        }
      });
    });
    
    req.on('error', (error) => {
      console.error('❌ Request error:', error);
    });
    
    req.write(postData);
    req.end();
    
  } catch (error) {
    console.error('❌ Error testing API endpoint:', error);
  }
}

testAPIEndpoint();
