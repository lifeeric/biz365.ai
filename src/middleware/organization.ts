import { Request, Response, NextFunction } from 'express';

// Extend Request interface to include organizationId
declare global {
  namespace Express {
    interface Request {
      organizationId?: string;
    }
  }
}

/**
 * Middleware to extract organization ID from user session
 * This should be used after authentication middleware
 */
export const requireOrganization = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Get organization ID from user session or JWT token
    // This assumes the auth middleware has already populated req.user
    if (req.user && (req.user as any).organizationId) {
      req.organizationId = (req.user as any).organizationId;
      return next();
    }

    // If no organization found, return error
    return res.status(400).json({
      success: false,
      message: 'Organization ID is required',
      error: 'No organization found for user',
    });
  } catch (error) {
    console.error('Organization middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to process organization',
      error: 'Internal server error',
    });
  }
};

export default requireOrganization;
