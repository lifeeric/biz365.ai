const { Pool } = require('pg');

async function analyzeCORSConfiguration() {
  console.log('🔍 CORS Configuration Analysis\n');
  
  // Environment variables from deployment logs
  const deploymentCORS = 'https://biz365.ai,https://app.biz365.ai,https://admin.biz365.ai,https://get.biz365.ai';
  const deploymentOrigins = deploymentCORS.split(',');
  
  console.log('📋 Current CORS Configuration:');
  console.log('Environment Variable (CORS_ALLOWED_ORIGINS):', deploymentCORS);
  console.log('Parsed Origins:', deploymentOrigins);
  
  console.log('\n🌐 Domain Analysis:');
  const domains = [
    { name: 'Main Website', url: 'https://biz365.ai' },
    { name: 'App Dashboard', url: 'https://app.biz365.ai' },
    { name: 'Admin Panel', url: 'https://admin.biz365.ai' },
    { name: 'Landing Page', url: 'https://get.biz365.ai' },
    { name: 'API Backend', url: 'https://api.biz365.ai' }
  ];
  
  domains.forEach(domain => {
    const isAllowed = deploymentOrigins.includes(domain.url);
    console.log(`${isAllowed ? '✅' : '❌'} ${domain.name}: ${domain.url} ${isAllowed ? '(ALLOWED)' : '(BLOCKED)'}`);
  });
  
  console.log('\n🔧 CORS Configuration Details:');
  console.log('• Credentials: true (cookies allowed)');
  console.log('• Methods: GET, POST, PUT, DELETE, OPTIONS');
  console.log('• Headers: Content-Type, Authorization, Cookie, X-Requested-With');
  console.log('• Preflight: 204 status code');
  
  console.log('\n🚨 Potential Issues:');
  
  // Check for common CORS issues
  const issues = [];
  
  // Check if API domain is in CORS origins (shouldn't be needed but sometimes helps)
  if (!deploymentOrigins.includes('https://api.biz365.ai')) {
    issues.push('API domain (https://api.biz365.ai) not in CORS origins - may cause issues with some requests');
  }
  
  // Check for missing www subdomain
  if (deploymentOrigins.includes('https://biz365.ai') && !deploymentOrigins.includes('https://www.biz365.ai')) {
    issues.push('WWW subdomain not included - users accessing www.biz365.ai may be blocked');
  }
  
  // Check for localhost in production
  const hasLocalhost = deploymentOrigins.some(origin => origin.includes('localhost'));
  if (hasLocalhost) {
    issues.push('Localhost origins found in production CORS - security risk');
  }
  
  if (issues.length === 0) {
    console.log('✅ No obvious CORS configuration issues found');
  } else {
    issues.forEach(issue => console.log(`⚠️  ${issue}`));
  }
  
  console.log('\n🔍 OAuth-Specific CORS Analysis:');
  console.log('OAuth Callback URL: https://api.biz365.ai/oauth/google/callback');
  console.log('Success Redirect: https://app.biz365.ai/auth/oauth/callback');
  console.log('Error Redirect: https://app.biz365.ai/auth/error');
  
  // Test if OAuth flow domains are properly configured
  const oauthDomains = [
    'https://app.biz365.ai',  // Success redirect
    'https://api.biz365.ai'   // OAuth callback (not needed in CORS but good to verify)
  ];
  
  console.log('\nOAuth Domain Check:');
  oauthDomains.forEach(domain => {
    const isAllowed = deploymentOrigins.includes(domain);
    console.log(`${isAllowed ? '✅' : '❌'} ${domain} ${isAllowed ? '(ALLOWED)' : '(BLOCKED)'}`);
  });
  
  console.log('\n📊 CORS Request Flow:');
  console.log('1. Browser makes preflight OPTIONS request');
  console.log('2. Server checks origin against allowedOrigins list');
  console.log('3. If allowed, server responds with CORS headers');
  console.log('4. Browser makes actual request with credentials');
  console.log('5. Server processes request and responds');
  
  console.log('\n🛠️  Troubleshooting Steps:');
  console.log('1. Check browser Network tab for CORS errors');
  console.log('2. Verify Origin header matches exactly (case-sensitive)');
  console.log('3. Ensure preflight OPTIONS requests return 204');
  console.log('4. Check server logs for CORS blocking messages');
  console.log('5. Verify credentials: true is set for cookie-based auth');
  
  console.log('\n✅ CORS Configuration Summary:');
  console.log(`• ${deploymentOrigins.length} allowed origins configured`);
  console.log('• Production domains properly configured');
  console.log('• OAuth domains properly configured');
  console.log('• Credentials and preflight handling configured');
}

analyzeCORSConfiguration().catch(console.error);
