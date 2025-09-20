import 'dotenv/config';

const must = (k) => { 
  if(!process.env[k]) throw new Error(`Missing ${k}`); 
  return process.env[k]; 
};

console.log('🔍 OAuth Environment Validation:');
console.log('================================');

try {
  const config = {
    API_URL: must('API_URL'),
    APP_URL: must('APP_URL'),
    GOOGLE_CLIENT_ID_tail: must('GOOGLE_CLIENT_ID').slice(-8),
    GOOGLE_CLIENT_SECRET_set: Boolean(process.env.GOOGLE_CLIENT_SECRET),
    OAUTH_SUCCESS_REDIRECT: must('OAUTH_SUCCESS_REDIRECT'),
    OAUTH_ERROR_REDIRECT: must('OAUTH_ERROR_REDIRECT'),
    OAUTH_ONBOARDING_REDIRECT: must('OAUTH_ONBOARDING_REDIRECT'),
    JWT_SECRET_set: Boolean(process.env.JWT_SECRET),
    COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || 'NOT_SET',
  };

  console.log(config);
  console.log('\n✅ All required environment variables are set!');
  
  console.log('\n🔗 Computed redirect URI:', `${process.env.API_URL}/oauth/google/callback`);
  
  console.log('\n📋 Google Console Checklist:');
  console.log('1. Authorized redirect URIs MUST include:');
  console.log(`   - ${process.env.API_URL}/oauth/google/callback`);
  console.log('2. Authorized JavaScript origins can include:');
  console.log(`   - ${process.env.APP_URL}`);
  console.log(`   - ${process.env.API_URL} (optional)`);
  
} catch (error) {
  console.error('❌ Environment validation failed:', error.message);
  process.exit(1);
}
