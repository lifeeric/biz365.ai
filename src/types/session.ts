import 'express-session';

declare module 'express-session' {
  interface SessionData {
    oauthState?: string;
    codeVerifier?: string;
    nonce?: string;
    oauthContext?: string; // 'login' or 'signup'
    oauthNext?: string; // redirect path after OAuth
  }
}
