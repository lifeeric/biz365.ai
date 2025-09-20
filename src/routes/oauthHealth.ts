import { Router } from 'express';
import { runtimeEnv } from '../config/runtimeEnv';

export const oauthHealth = Router();

oauthHealth.get('/oauth/health', (req, res) => {
  res.json({
    ok: true,
    nodeEnv: runtimeEnv.nodeEnv,
    apiUrl: runtimeEnv.apiUrl,
    appUrl: runtimeEnv.appUrl,
    googleClientIdTail: runtimeEnv.googleClientId.slice(-8),
    redirectUri: runtimeEnv.googleRedirectUri,
    cookieDomain: runtimeEnv.cookieDomain || null,
    timestamp: new Date().toISOString()
  });
});

oauthHealth.get('/oauth/debug', (req, res) => {
  res.json({
    environment: {
      NODE_ENV: runtimeEnv.nodeEnv,
      API_URL: runtimeEnv.apiUrl,
      APP_URL: runtimeEnv.appUrl,
      COOKIE_DOMAIN: runtimeEnv.cookieDomain,
    },
    oauth: {
      googleClientId: runtimeEnv.googleClientId ? `${runtimeEnv.googleClientId.slice(0, 8)}...${runtimeEnv.googleClientId.slice(-8)}` : 'NOT_SET',
      googleClientSecret: runtimeEnv.googleClientSecret ? 'SET' : 'NOT_SET',
      redirectUri: runtimeEnv.googleRedirectUri,
      successRedirect: runtimeEnv.successRedirectApp,
      errorRedirect: runtimeEnv.errorRedirect,
      onboardingRedirect: runtimeEnv.successRedirectApp + '/onboarding/step1',
    },
    jwt: {
      secret: process.env.JWT_SECRET ? 'SET' : 'NOT_SET',
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    },
    timestamp: new Date().toISOString()
  });
});
