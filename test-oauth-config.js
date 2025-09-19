// Test OAuth Configuration
console.log('🔍 Testing OAuth Configuration...');

// Check environment variables
console.log('\n1️⃣ Environment Variables:');
console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET');
console.log('GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'SET' : 'NOT SET');
console.log('API_URL:', process.env.PUBLIC_API_URL || 'NOT SET');

// Test OAuth URLs
console.log('\n2️⃣ OAuth URLs:');
const apiUrl = process.env.PUBLIC_API_URL || 'https://api.biz365.ai';
console.log('API URL:', apiUrl);
console.log('Google Callback URL:', `${apiUrl}/oauth/google/callback`);
console.log('Success Redirect:', process.env.OAUTH_SUCCESS_REDIRECT || 'https://app.biz365.ai');
console.log('Error Redirect:', process.env.OAUTH_ERROR_REDIRECT || 'https://app.biz365.ai/auth/error');

// Test Google OAuth token exchange URL
console.log('\n3️⃣ Google OAuth URLs:');
console.log('Token Exchange URL:', 'https://oauth2.googleapis.com/token');
console.log('User Info URL:', 'https://www.googleapis.com/oauth2/v2/userinfo');

// Test JWT generation
console.log('\n4️⃣ JWT Test:');
try {
  const jwt = require('jsonwebtoken');
  const secret = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
  
  const testPayload = {
    userId: 'test-user-id',
    email: 'test@example.com',
    firstName: 'Test',
    orgId: 'test-org-id',
    role: 'user'
  };
  
  const token = jwt.sign(testPayload, secret, { expiresIn: '7d' });
  console.log('✅ JWT generation: SUCCESS');
  console.log('Token length:', token.length);
} catch (error) {
  console.log('❌ JWT generation: FAILED');
  console.log('Error:', error.message);
}

console.log('\n✅ OAuth configuration test completed!');
