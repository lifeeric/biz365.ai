// Test OAuth Flow with Environment Variables
require('./set-oauth-env.js');

const { env } = require('./dist/config/env.js');

console.log('🔍 Testing OAuth Flow Configuration...');

console.log('\n1️⃣ OAuth Configuration:');
console.log('Google Client ID:', env.googleClientId ? 'SET' : 'NOT SET');
console.log('Google Client Secret:', env.googleClientSecret ? 'SET' : 'NOT SET');
console.log('JWT Secret:', env.jwtSecret ? 'SET' : 'NOT SET');

console.log('\n2️⃣ OAuth URLs:');
console.log('API URL:', env.apiUrl);
console.log('Success Redirect:', env.oauthSuccessRedirect);
console.log('Error Redirect:', env.oauthErrorRedirect);
console.log('Onboarding Redirect:', env.oauthOnboardingRedirect);

console.log('\n3️⃣ Google OAuth URLs:');
console.log('Google Auth URL:', `https://accounts.google.com/o/oauth2/v2/auth?client_id=${env.googleClientId}&redirect_uri=${encodeURIComponent(`${env.apiUrl}/oauth/google/callback`)}&scope=openid%20email%20profile&response_type=code`);
console.log('Google Callback URL:', `${env.apiUrl}/oauth/google/callback`);

console.log('\n4️⃣ Testing JWT Generation:');
try {
  const jwt = require('jsonwebtoken');
  const testPayload = {
    userId: 'test-user-id',
    email: 'test@example.com',
    firstName: 'Test',
    orgId: 'test-org-id',
    role: 'user'
  };
  
  const token = jwt.sign(testPayload, env.jwtSecret, { expiresIn: '7d' });
  console.log('✅ JWT generation: SUCCESS');
  console.log('Token length:', token.length);
  
  // Test verification
  const decoded = jwt.verify(token, env.jwtSecret);
  console.log('✅ JWT verification: SUCCESS');
  console.log('Decoded payload:', decoded);
} catch (error) {
  console.log('❌ JWT test failed:', error.message);
}

console.log('\n✅ OAuth flow configuration test completed!');
console.log('The OAuth callback should now work properly with the Google credentials.');
