import type { Response } from 'express';
import { runtimeEnv } from '../config/runtimeEnv';
import { JWTService } from '../lib/jwt';

export function setSessionCookie(res: Response, name: string, token: string) {
  // Standardized cookie configuration pattern using runtime environment
  const cookieOpts = runtimeEnv.isProd
    ? { 
        httpOnly: true, 
        secure: true, 
        sameSite: 'none' as const, 
        domain: runtimeEnv.cookieDomain, 
        path: '/', 
        maxAge: 7 * 24 * 3600 * 1000 // 7 days
      }
    : { 
        httpOnly: true, 
        secure: false, 
        sameSite: 'lax' as const, 
        path: '/', 
        maxAge: 7 * 24 * 3600 * 1000 // 7 days
      };

  res.cookie(name, token, cookieOpts);
}

// Convenience function that uses the standard cookie name
export function setAuthCookie(res: Response, token: string) {
  const cookieName = JWTService.getCookieName();
  setSessionCookie(res, cookieName, token);
}

// Clear auth cookie with same options as setAuthCookie
export function clearAuthCookie(res: Response) {
  const cookieName = JWTService.getCookieName();
  
  const cookieOpts = runtimeEnv.isProd
    ? { 
        httpOnly: true, 
        secure: true, 
        sameSite: 'none' as const, 
        domain: runtimeEnv.cookieDomain, 
        path: '/'
      }
    : { 
        httpOnly: true, 
        secure: false, 
        sameSite: 'lax' as const, 
        path: '/'
      };

  res.clearCookie(cookieName, cookieOpts);
}
