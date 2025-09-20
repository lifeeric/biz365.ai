import assert from 'node:assert';

function must(name: string, v?: string) {
  assert(v && v.trim().length > 0, `Missing required env: ${name}`);
  return v.trim();
}

export const oauthEnv = {
  nodeEnv: process.env.NODE_ENV || 'production',
  apiUrl: must('API_URL', process.env.API_URL), // e.g. https://api.biz365.ai
  appUrl: must('APP_URL', process.env.APP_URL), // e.g. https://app.biz365.ai
  googleClientId: must('GOOGLE_CLIENT_ID', process.env.GOOGLE_CLIENT_ID),
  googleClientSecret: must('GOOGLE_CLIENT_SECRET', process.env.GOOGLE_CLIENT_SECRET),
  jwtSecret: must('JWT_SECRET', process.env.JWT_SECRET),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // optional; if set we honor it, else auto-compute cookie domain
  cookieDomain: process.env.COOKIE_DOMAIN,
  // success/error/onboarding redirects expected on app.*
  oauthSuccessRedirect: must('OAUTH_SUCCESS_REDIRECT', process.env.OAUTH_SUCCESS_REDIRECT),
  oauthOnboardingRedirect: must('OAUTH_ONBOARDING_REDIRECT', process.env.OAUTH_ONBOARDING_REDIRECT),
  oauthErrorRedirect: must('OAUTH_ERROR_REDIRECT', process.env.OAUTH_ERROR_REDIRECT),
};
