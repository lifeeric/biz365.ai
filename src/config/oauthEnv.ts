import assert from 'node:assert';

function must(name: string, v?: string) {
  assert(v && v.trim().length > 0, `Missing required env: ${name}`);
  return v.trim();
}

// Fallback values for production deployment
const getApiUrl = () => {
  return process.env.API_URL || process.env.API_BASE_URL || 'https://api.biz365.ai';
};

const getAppUrl = () => {
  return process.env.APP_URL || process.env.PUBLIC_APP_URL || 'https://app.biz365.ai';
};

const getGoogleClientId = () => {
  return process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_OAUTH_CLIENT_ID || '';
};

const getGoogleClientSecret = () => {
  return process.env.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_OAUTH_CLIENT_SECRET || '';
};

const getJwtSecret = () => {
  return process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
};

const getOauthSuccessRedirect = () => {
  return process.env.OAUTH_SUCCESS_REDIRECT || process.env.PUBLIC_APP_URL + '/auth/success' || 'https://app.biz365.ai/auth/success';
};

const getOauthErrorRedirect = () => {
  return process.env.OAUTH_ERROR_REDIRECT || process.env.PUBLIC_APP_URL + '/auth/error' || 'https://app.biz365.ai/auth/error';
};

const getOauthOnboardingRedirect = () => {
  return process.env.OAUTH_ONBOARDING_REDIRECT || process.env.PUBLIC_APP_URL + '/onboarding' || 'https://app.biz365.ai/onboarding';
};

export const oauthEnv = {
  nodeEnv: process.env.NODE_ENV || 'production',
  apiUrl: getApiUrl(),
  appUrl: getAppUrl(),
  googleClientId: getGoogleClientId(),
  googleClientSecret: getGoogleClientSecret(),
  jwtSecret: getJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // optional; if set we honor it, else auto-compute cookie domain
  cookieDomain: process.env.COOKIE_DOMAIN,
  // success/error/onboarding redirects expected on app.*
  oauthSuccessRedirect: getOauthSuccessRedirect(),
  oauthOnboardingRedirect: getOauthOnboardingRedirect(),
  oauthErrorRedirect: getOauthErrorRedirect(),
};
