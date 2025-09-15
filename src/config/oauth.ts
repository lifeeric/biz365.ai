import { env } from './env';

export const oauthConfig = {
  google: {
    clientID: env.googleClientId || process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: env.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET || '',
    callbackURL: `${env.apiUrl}/auth/oauth/callback/google`,
    scope: ['profile', 'email']
  },
  apple: {
    clientID: env.appleClientId || process.env.APPLE_CLIENT_ID || 'com.biz365.app',
    teamID: env.appleTeamId || process.env.APPLE_TEAM_ID || 'S6P4LLGR6R',
    keyID: env.appleKeyId || process.env.APPLE_KEY_ID || '9UX9US6T2J',
    privateKey: env.applePrivateKey || process.env.APPLE_PRIVATE_KEY || `-----BEGIN PRIVATE KEY-----
MIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQgpeRP/ecDd4pIqPzE
JPQMMk4U7+vH3517XSJXI8G/TgmgCgYIKoZIzj0DAQehRANCAATZTVbVXL8FVSdX
j7pClw4s5wIJXd+Bgst+GGUH1/KkCgYbZxj+cGGQRoFhN/ypeZFE61D3D29KOLmm
68OJlRvV
-----END PRIVATE KEY-----`,
    callbackURL: `${env.apiUrl}/auth/oauth/callback/apple`,
    scope: ['name', 'email']
  }
};

export default oauthConfig;

