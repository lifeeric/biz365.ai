import { Request, Response, NextFunction } from 'express';
import { AuthenticatedUser } from '../lib/jwt';
import { AuthenticatedRequest } from '../types/auth';

export const isAdmin = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // Check if user is authenticated
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // Check if user has admin role
    const isAdmin = authReq.user.role === 'admin' || authReq.user.role === 'super_admin';

    // Check if user has admin role
    if (!isAdmin) {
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
