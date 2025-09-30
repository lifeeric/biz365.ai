import { Request, Response, NextFunction } from 'express';
import { AuthenticatedUser } from '../lib/jwt';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser & {
    id?: string; // Alias for userId
    organizationId?: string; // Alias for orgId
    isAdmin?: boolean; // Computed from role
  };
}

export const isAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  try {
    // Check if user is authenticated
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // Add convenience properties for compatibility
    req.user.id = req.user.userId;
    req.user.organizationId = req.user.orgId;
    req.user.isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';

    // Check if user has admin role
    if (!req.user.isAdmin) {
      res.status(403).json({
        success: false,
        error: 'Admin access required'
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Admin auth middleware error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
};
