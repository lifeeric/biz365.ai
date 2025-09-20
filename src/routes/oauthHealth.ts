import { Router } from 'express';
import { oauthEnv } from '../config/oauthEnv';
import { getGoogleRedirectUri } from '../config/oauth';

export const oauthHealth = Router();

oauthHealth.get('/oauth/health', (req, res) => {
  res.json({
    ok: true,
    nodeEnv: oauthEnv.nodeEnv,
    apiUrl: oauthEnv.apiUrl,
    appUrl: oauthEnv.appUrl,
    googleClientIdTail: oauthEnv.googleClientId.slice(-8),
    redirectUri: getGoogleRedirectUri(),
    cookieDomain: oauthEnv.cookieDomain || null,
    timestamp: new Date().toISOString()
  });
});

oauthHealth.get('/oauth/debug', (req, res) => {
  res.json({
    environment: {
      NODE_ENV: process.env.NODE_ENV,
      API_URL: process.env.API_URL,
      APP_URL: process.env.APP_URL,
      COOKIE_DOMAIN: process.env.COOKIE_DOMAIN,
    },
    oauth: {
      googleClientId: oauthEnv.googleClientId ? `${oauthEnv.googleClientId.slice(0, 8)}...${oauthEnv.googleClientId.slice(-8)}` : 'NOT_SET',
      googleClientSecret: oauthEnv.googleClientSecret ? 'SET' : 'NOT_SET',
      redirectUri: getGoogleRedirectUri(),
      successRedirect: oauthEnv.oauthSuccessRedirect,
      errorRedirect: oauthEnv.oauthErrorRedirect,
      onboardingRedirect: oauthEnv.oauthOnboardingRedirect,
    },
    jwt: {
      secret: oauthEnv.jwtSecret ? 'SET' : 'NOT_SET',
      expiresIn: oauthEnv.jwtExpiresIn,
    },
    timestamp: new Date().toISOString()
  });
});
