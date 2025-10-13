import { Request, Response, NextFunction } from 'express';
import { JWTService, JWTPayload, AuthenticatedUser, DatabaseUser } from '../lib/jwt';
import { clearAuthCookie } from '../utils/cookies';
import { pool } from '../db/database';
import { AuthenticatedRequest } from '../types/auth';

/**
 * Enhanced authentication middleware that validates JWT AND user existence in database
 */
export const authenticateToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // Get token from Authorization header (primary) or cookies (fallback)
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies[JWTService.getCookieName()];
    
    let token = null;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.replace('Bearer ', '');
      console.log('🔑 Token found in Authorization header');
    } else if (cookieToken) {
      token = cookieToken;
      console.log('🍪 Token found in cookies');
    }

    if (!token) {
      console.log('❌ No auth token found in headers or cookies');
      res.status(401).json({ 
        error: 'Access token required',
        code: 'NO_TOKEN'
      });
      return;
    }

    // Verify JWT token
    let payload: JWTPayload;
    try {
      payload = JWTService.verifyToken(token);
    } catch (error) {
      res.status(403).json({ 
        error: 'Invalid or expired token',
        code: 'INVALID_TOKEN'
      });
      return;
    }

    // Validate user exists in database
    const userResult = await pool.query(`
      SELECT 
        u.id,
        u.email,
        u.first_name,
        u.last_name,
        u.full_name,
        COALESCE(u.organization_id, member_org.organization_id) AS organization_id,
        u.is_active,
        u.deleted_at,
        u.email_verified_at,
        u.created_at,
        u.last_login_at
      FROM app.users u
      LEFT JOIN LATERAL (
        SELECT om.organization_id
        FROM app.organization_members om
        WHERE om.user_id = u.id
          AND om.status = 'active'
        ORDER BY om.created_at DESC
        LIMIT 1
      ) member_org ON true
      WHERE u.id = $1 AND u.deleted_at IS NULL
    `, [payload.userId]);

    if (userResult.rows.length === 0) {
      // User doesn't exist or is deleted - clear token and return error
      clearAuthCookie(res);
      
      res.status(401).json({ 
        error: 'User not found or account deleted',
        code: 'USER_NOT_FOUND'
      });
      return;
    }

    const user = userResult.rows[0];

    // Check if user is active
    if (!user.is_active) {
      res.status(401).json({ 
        error: 'Account is deactivated',
        code: 'ACCOUNT_DEACTIVATED'
      });
      return;
    }

    // Add user data to request with compatibility properties
    const resolvedOrgId = user.organization_id ? String(user.organization_id) : payload.orgId;
    const authenticatedUser: AuthenticatedUser = {
      ...payload,
      orgId: resolvedOrgId,
      dbUser: user as DatabaseUser, // Include fresh user data from DB
    };
    
    (req as AuthenticatedRequest).user = authenticatedUser;

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ 
      error: 'Authentication failed',
      code: 'AUTH_ERROR'
    });
  }
};

/**
 * Optional authentication - doesn't fail if no token
 */
export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const token = req.cookies[JWTService.getCookieName()] || 
                  req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      req.user = undefined;
      next();
      return;
    }

    // Try to authenticate, but don't fail if invalid
    try {
      const payload = JWTService.verifyToken(token);
      
      const userResult = await pool.query(`
        SELECT 
          u.id,
          u.email,
          u.first_name,
          u.last_name,
          u.full_name,
          COALESCE(u.organization_id, member_org.organization_id) AS organization_id,
          u.is_active,
          u.deleted_at,
          u.email_verified_at,
          u.created_at,
          u.last_login_at
        FROM app.users u
        LEFT JOIN LATERAL (
          SELECT om.organization_id
          FROM app.organization_members om
          WHERE om.user_id = u.id
            AND om.status = 'active'
          ORDER BY om.created_at DESC
          LIMIT 1
        ) member_org ON true
        WHERE u.id = $1 AND u.deleted_at IS NULL
      `, [payload.userId]);

      if (userResult.rows.length > 0 && userResult.rows[0].is_active) {
        const user = userResult.rows[0];
        (req as AuthenticatedRequest).user = {
          ...payload,
          orgId: user.organization_id ? String(user.organization_id) : payload.orgId,
          dbUser: user as DatabaseUser
        } as AuthenticatedUser;
      } else {
        (req as any).user = undefined;
      }
    } catch (error) {
      (req as any).user = undefined;
    }

    next();
  } catch (error) {
    console.error('Optional auth error:', error);
    (req as any).user = undefined;
    next();
  }
};

/**
 * Role-based authorization
 */
export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ 
        error: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ 
        error: 'Insufficient permissions',
        code: 'INSUFFICIENT_PERMISSIONS'
      });
      return;
    }

    next();
  };
};

/**
 * Check if user is authenticated (for frontend)
 */
export const checkAuth = async (req: Request, res: Response): Promise<void> => {
  try {
    const token = req.cookies[JWTService.getCookieName()] || 
                  req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      res.json({ 
        authenticated: false,
        user: null 
      });
      return;
    }

    const payload = JWTService.verifyToken(token);
    
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name, is_active, deleted_at, 
             email_verified_at, created_at, last_login_at
      FROM app.users 
      WHERE id = $1 AND deleted_at IS NULL
    `, [payload.userId]);

    if (userResult.rows.length === 0 || !userResult.rows[0].is_active) {
      // Clear invalid token
      clearAuthCookie(res);
      
      res.json({ 
        authenticated: false,
        user: null 
      });
      return;
    }

    const user = userResult.rows[0];
    
    res.json({ 
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        emailVerified: !!user.email_verified_at,
        createdAt: user.created_at,
        lastLoginAt: user.last_login_at
      }
    });
  } catch (error) {
    console.error('Auth check error:', error);
    res.json({ 
      authenticated: false,
      user: null 
    });
  }
};

// Export alias for backward compatibility
export const authenticate = authenticateToken;
