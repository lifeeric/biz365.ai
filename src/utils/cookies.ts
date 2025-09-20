import type { Response } from 'express';
import { oauthEnv } from '../config/oauthEnv';

export function setSessionCookie(res: Response, name: string, token: string) {
  // In prod with HTTPS + sameSite=None we must set secure:true
  const isProd = oauthEnv.nodeEnv === 'production';

  // If COOKIE_DOMAIN not set, derive it only for *.biz365.ai hosts
  // Otherwise leave domain undefined (browser will default to host)
  const domain = oauthEnv.cookieDomain && oauthEnv.cookieDomain.startsWith('.')
    ? oauthEnv.cookieDomain
    : undefined;

  res.cookie(name, token, {
    httpOnly: true,
    secure: isProd,               // required for SameSite=None on HTTPS
    sameSite: isProd ? 'none' : 'lax',
    domain,                       // allow cross-subdomain in prod
    path: '/',
    maxAge: 7 * 24 * 3600 * 1000, // 7 days
  });
}
