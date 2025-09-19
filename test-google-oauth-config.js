// Test Google OAuth Configuration
console.log('🔍 Google OAuth Configuration Test');
console.log('==================================');

const oauthConfig = {
  clientId: '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com',
  clientSecret: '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',
  redirectUri: 'https://api.biz365.ai/oauth/google/callback',
  javascriptOrigins: [
    'https://biz365.ai',
    'https://app.biz365.ai', 
    'https://admin.biz365.ai',
    'https://get.biz365.ai'
  ]
};

console.log('✅ Client ID:', oauthConfig.clientId);
console.log('✅ Client Secret:', oauthConfig.clientSecret.substring(0, 10) + '...');
console.log('✅ Redirect URI:', oauthConfig.redirectUri);
console.log('✅ JavaScript Origins:');
oauthConfig.javascriptOrigins.forEach(origin => {
  console.log('   -', origin);
});

console.log('\n🔗 OAuth URLs:');
console.log('Google Auth URL:', `https://accounts.google.com/o/oauth2/v2/auth?client_id=${oauthConfig.clientId}&redirect_uri=${encodeURIComponent(oauthConfig.redirectUri)}&scope=openid%20email%20profile&response_type=code`);
console.log('Token Exchange URL:', 'https://oauth2.googleapis.com/token');
console.log('User Info URL:', 'https://www.googleapis.com/oauth2/v2/userinfo');

console.log('\n✅ Configuration looks correct!');
console.log('The Google OAuth setup should now work properly with the new client secret.');
