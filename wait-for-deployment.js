const fetch = require('node-fetch');

async function waitForDeployment() {
  console.log('⏳ Waiting for deployment to complete...\n');
  console.log('Target version: p2-oauth-db-fix\n');
  
  let attempts = 0;
  const maxAttempts = 60; // 5 minutes (every 5 seconds)
  
  while (attempts < maxAttempts) {
    try {
      const response = await fetch('https://api.biz365.ai/health');
      const data = await response.json();
      
      process.stdout.write(`\r[${attempts + 1}/${maxAttempts}] Current version: ${data.version}   `);
      
      if (data.version === 'p2-oauth-db-fix') {
        console.log('\n\n✅ Deployment complete!');
        console.log(`   Version: ${data.version}`);
        console.log(`   Time: ${data.time}`);
        console.log('\nNow testing OAuth flow...\n');
        return true;
      }
      
      attempts++;
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      
    } catch (error) {
      console.error(`\n❌ Error checking deployment: ${error.message}`);
      attempts++;
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
  
  console.log('\n\n⚠️  Deployment timeout - still showing old version');
  return false;
}

waitForDeployment().then(success => {
  if (!success) {
    console.log('Please check Coolify deployment logs');
    process.exit(1);
  }
});

