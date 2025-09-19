import 'dotenv/config';

// Debug logging for environment variables
console.log('🔍 Environment Debug:');
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('FRONTEND_ORIGINS:', process.env.FRONTEND_ORIGINS);
console.log('BASE_DOMAIN:', process.env.BASE_DOMAIN);

const required = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env ${k}`);
  return v;
};

const parseCors = (v?: string) =>
  (v ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),

  baseDomain: process.env.BASE_DOMAIN || 'localhost',
  appSub: process.env.APP_SUBDOMAIN ?? 'app',
  adminSub: process.env.ADMIN_SUBDOMAIN ?? 'admin',
  apiSub: process.env.API_SUBDOMAIN ?? 'api',

  apiUrl: process.env.PUBLIC_API_URL ?? `https://${process.env.API_SUBDOMAIN}.${process.env.BASE_DOMAIN}`,
  appUrl: process.env.PUBLIC_APP_URL ?? `https://${process.env.APP_SUBDOMAIN}.${process.env.BASE_DOMAIN}`,
  adminUrl: process.env.PUBLIC_ADMIN_URL ?? `https://${process.env.ADMIN_SUBDOMAIN}.${process.env.BASE_DOMAIN}`,

  corsOrigins: parseCors(process.env.FRONTEND_ORIGINS).length > 0 
    ? parseCors(process.env.FRONTEND_ORIGINS) 
    : [
        'http://localhost:3000',
        'https://biz365.ai',
        'https://app.biz365.ai',
        'https://admin.biz365.ai',
        'https://get.biz365.ai'
      ],

  jwtCookieName: process.env.JWT_COOKIE_NAME || 'auth_token',
  jwtSecret: process.env.JWT_SECRET || (() => {
    console.warn('⚠️  JWT_SECRET not set, using fallback secret (NOT SECURE FOR PRODUCTION)');
    return 'fallback-jwt-secret-for-development-only';
  })(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  cookieDomain: process.env.COOKIE_DOMAIN || '.biz365.ai',

  databaseUrl: required('DATABASE_URL'),
  
  // Database connection details
  dbHost: process.env.DB_HOST || process.env.PGHOST || 'localhost',
  dbPort: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
  dbName: process.env.DB_NAME || process.env.PGDATABASE || 'biz365',
  dbUser: process.env.DB_USER || process.env.PGUSER || 'biz365_user',
  dbPassword: process.env.DB_PASSWORD || process.env.PGPASSWORD || '',

  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  redisPassword: process.env.REDIS_PASSWORD ?? '',
  redisDb: Number(process.env.REDIS_DB ?? 0),

  smtp: {
    host: required('SMTP_HOST'),
    port: Number(required('SMTP_PORT')),
    secure: (process.env.SMTP_SECURE ?? 'false') === 'true',
    user: required('SMTP_USER'),
    pass: required('SMTP_PASS'),
    fromName: required('EMAIL_FROM_NAME'),
    fromAddress: required('EMAIL_FROM_ADDRESS'),
  },

  // OTP Configuration
  otp: {
    windowSec: Number(process.env.OTP_WINDOW_SEC) || 600, // 10 minutes
    resendWindowSec: Number(process.env.OTP_RESEND_WINDOW_SEC) || 45, // 45 seconds
    sendLimit: Number(process.env.OTP_SEND_LIMIT) || 3, // 3 sends per window
    verifyLimit: Number(process.env.OTP_VERIFY_LIMIT) || 5, // 5 verify attempts
  },

          openaiKey: process.env.OPENAI_API_KEY ?? '',
          openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',

          // OAuth Configuration
          googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
          googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
          appleClientId: process.env.APPLE_CLIENT_ID ?? 'com.biz365.app',
          appleTeamId: process.env.APPLE_TEAM_ID ?? 'S6P4LLGR6R',
          appleKeyId: process.env.APPLE_KEY_ID ?? '9UX9US6T2J',
          applePrivateKey: process.env.APPLE_PRIVATE_KEY ?? `-----BEGIN PRIVATE KEY-----
MIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQgpeRP/ecDd4pIqPzE
JPQMMk4U7+vH3517XSJXI8G/TgmgCgYIKoZIzj0DAQehRANCAATZTVbVXL8FVSdX
j7pClw4s5wIJXd+Bgst+GGUH1/KkCgYbZxj+cGGQRoFhN/ypeZFE61D3D29KOLmm
68OJlRvV
-----END PRIVATE KEY-----`,
          googleAllowedRedirects: parseCors(process.env.GOOGLE_ALLOWED_REDIRECTS),
          appleAllowedRedirects: parseCors(process.env.APPLE_ALLOWED_REDIRECTS),

          // OAuth Redirect URLs
          oauthSuccessRedirect: process.env.OAUTH_SUCCESS_REDIRECT ?? 'https://app.biz365.ai',
          oauthErrorRedirect: process.env.OAUTH_ERROR_REDIRECT ?? 'https://app.biz365.ai/auth/error',
          oauthOnboardingRedirect: process.env.OAUTH_ONBOARDING_REDIRECT ?? 'https://app.biz365.ai/onboarding/step1',
};
