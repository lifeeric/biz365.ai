import * as jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { runtimeEnv } from '../config/runtimeEnv';

export interface JWTPayload {
  userId: string;
  email: string;
  firstName: string;
  lastName?: string;
  orgId: string;
  role: string;
}

export interface DatabaseUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  organization_id?: string | null;
  organization_name?: string | null;
  is_active: boolean;
  deleted_at: string | null;
  email_verified_at: string | null;
  created_at: string;
  last_login_at: string | null;
}

export interface AuthenticatedUser extends JWTPayload {
  dbUser: DatabaseUser;
}

export class JWTService {
  private static readonly SECRET = process.env.JWT_SECRET || (() => {
    console.warn('⚠️  JWT_SECRET not set, using fallback secret (NOT SECURE FOR PRODUCTION)');
    return 'fallback-jwt-secret-for-development-only';
  })();
  private static readonly EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
  private static readonly COOKIE_NAME = runtimeEnv.jwtCookieName;

  static generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
    return jwt.sign(payload, this.SECRET as jwt.Secret, {
      expiresIn: this.EXPIRES_IN as any,
    });
  }

  static verifyToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, this.SECRET as jwt.Secret) as JWTPayload;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  static getCookieName(): string {
    return this.COOKIE_NAME;
  }

  static setTokenCookie(res: Response, token: string): void {
    // Use standardized cookie configuration from runtime environment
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

    res.cookie(this.COOKIE_NAME, token, cookieOpts);
  }

  static clearTokenCookie(res: Response): void {
    // Use standardized cookie configuration from runtime environment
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

    res.clearCookie(this.COOKIE_NAME, cookieOpts);
  }
}

export const authenticateToken = (req: Request, res: Response, next: NextFunction): void => {
  const token = req.cookies[JWTService.getCookieName()];

  if (!token) {
    res.status(401).json({ error: 'Access token required' });
    return;
  }

  try {
    const payload = JWTService.verifyToken(token);
    req.user = payload;
    next();
  } catch (error) {
    res.status(403).json({ error: 'Invalid or expired token' });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    next();
  };
};

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}
