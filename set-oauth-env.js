// Set OAuth Environment Variables for Production
console.log('🔧 Setting OAuth Environment Variables...');

// Set the environment variables
process.env.GOOGLE_CLIENT_ID = '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = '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';
process.env.JWT_SECRET = 'biz365-super-secret-jwt-key-for-production-2024';
process.env.OAUTH_SUCCESS_REDIRECT = 'https://app.biz365.ai';
process.env.OAUTH_ERROR_REDIRECT = 'https://app.biz365.ai/auth/error';
process.env.OAUTH_ONBOARDING_REDIRECT = 'https://app.biz365.ai/onboarding/step1';

console.log('✅ Environment variables set:');
console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET');
console.log('GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'SET' : 'NOT SET');
console.log('OAUTH_SUCCESS_REDIRECT:', process.env.OAUTH_SUCCESS_REDIRECT);
console.log('OAUTH_ERROR_REDIRECT:', process.env.OAUTH_ERROR_REDIRECT);
console.log('OAUTH_ONBOARDING_REDIRECT:', process.env.OAUTH_ONBOARDING_REDIRECT);

console.log('\n🎯 OAuth configuration is now ready for production!');
