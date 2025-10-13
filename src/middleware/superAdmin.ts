/**
 * Super Admin Middleware
 * Verifies that the authenticated user has super_admin role
 * Used for Biz365 platform-level administration
 */

import { Request, Response, NextFunction } from 'express';

export interface SuperAdminRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: string;
    orgId?: string;
    firstName?: string;
    lastName?: string;
  };
}

/**
 * Middleware to check if user is a super admin
 * Must be used after authenticateToken middleware
 */
export const isSuperAdmin = (
  req: SuperAdminRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Check if user is authenticated
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required',
        message: 'Please login to access this resource'
      });
      return;
    }

    // Check if user has super_admin role
    if (req.user.role !== 'super_admin') {
      res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'Super admin privileges required to access this resource'
      });
      return;
    }

    // User is super admin, proceed
    next();
  } catch (error) {
    console.error('Super admin middleware error:', error);
    res.status(500).json({
      success: false,
      error: 'Authorization check failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Middleware to check if user is either super_admin or organization admin
 * Useful for endpoints that can be accessed by both
 */
export const isSuperAdminOrOrgAdmin = (
  req: SuperAdminRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    const allowedRoles = ['super_admin', 'admin', 'owner'];
    
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'Admin privileges required'
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Admin middleware error:', error);
    res.status(500).json({
      success: false,
      error: 'Authorization check failed'
    });
  }
};

export default { isSuperAdmin, isSuperAdminOrOrgAdmin };

