import { runtimeEnv } from './runtimeEnv';

export function getGoogleRedirectUri() {
  // Single canonical callback used everywhere
  return runtimeEnv.googleRedirectUri;
}

export function getAppleRedirectUri() {
  // Single canonical callback used everywhere
  return runtimeEnv.appleRedirectUri;
}

export const googleScope = 'openid email profile';

export const oauthConfig = {
  google: {
    clientID: runtimeEnv.googleClientId,
    clientSecret: runtimeEnv.googleClientSecret,
    callbackURL: getGoogleRedirectUri(),
    scope: googleScope.split(' ')
  },
  apple: {
    clientID: process.env.APPLE_CLIENT_ID || 'com.biz365.app',
    teamID: process.env.APPLE_TEAM_ID || 'S6P4LLGR6R',
    keyID: process.env.APPLE_KEY_ID || '9UX9US6T2J',
    privateKey: process.env.APPLE_PRIVATE_KEY || `-----BEGIN PRIVATE KEY-----
MIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQgpeRP/ecDd4pIqPzE
JPQMMk4U7+vH3517XSJXI8G/TgmgCgYIKoZIzj0DAQehRANCAATZTVbVXL8FVSdX
j7pClw4s5wIJXd+Bgst+GGUH1/KkCgYbZxj+cGGQRoFhN/ypeZFE61D3D29KOLmm
68OJlRvV
-----END PRIVATE KEY-----`,
    callbackURL: getAppleRedirectUri(),
    scope: ['name', 'email']
  }
};

export default oauthConfig;

