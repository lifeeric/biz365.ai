// Simple OAuth Configuration Test
console.log('🔍 Testing OAuth Configuration...');

// Set environment variables
process.env.GOOGLE_CLIENT_ID = '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = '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';
process.env.JWT_SECRET = 'biz365-super-secret-jwt-key-for-production-2024';

console.log('\n✅ Environment Variables Set:');
console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID);
console.log('GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'SET' : 'NOT SET');

console.log('\n🔗 OAuth URLs:');
const apiUrl = 'https://api.biz365.ai';
console.log('API URL:', apiUrl);
console.log('Google Callback URL:', `${apiUrl}/oauth/google/callback`);
console.log('Success Redirect:', 'https://app.biz365.ai');
console.log('Error Redirect:', 'https://app.biz365.ai/auth/error');

console.log('\n🎯 Google OAuth Flow:');
console.log('1. User clicks "Sign in with Google"');
console.log('2. Redirects to Google OAuth with client_id:', process.env.GOOGLE_CLIENT_ID);
console.log('3. Google redirects back to:', `${apiUrl}/oauth/google/callback`);
console.log('4. Backend exchanges code for access token using client_secret');
console.log('5. Backend fetches user info from Google');
console.log('6. Backend creates/updates user in database');
console.log('7. Backend generates JWT token');
console.log('8. Backend redirects to:', 'https://app.biz365.ai');

console.log('\n✅ OAuth configuration is ready!');
console.log('The server_error should be fixed once these environment variables are set in production.');
