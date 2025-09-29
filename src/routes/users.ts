import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query } from 'express-validator';
import crypto from 'crypto';
import UserService from '../services/userService';
import EmailService from '../services/emailService';
import { validateRequest } from '../middleware/validateRequest';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Create user (with welcome email)
router.post('/',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('firstName').optional().isString().withMessage('First name must be a string'),
    body('lastName').optional().isString().withMessage('Last name must be a string'),
    body('phone').optional().isString().withMessage('Phone must be a string'),
    body('role').optional().isIn(['super_admin', 'admin', 'manager', 'agent', 'viewer']).withMessage('Invalid role'),
    body('organizationId').optional().isUUID().withMessage('Valid organization ID is required'),
    body('sendWelcomeEmail').optional().isBoolean().withMessage('Send welcome email must be boolean'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userData = req.body;
      
      const user = await UserService.createUser({
        ...userData,
        sendWelcomeEmail: userData.sendWelcomeEmail !== false, // Default to true
      });
      
      // Remove password from response
      const { password, ...userWithoutPassword } = user;
      
      res.status(201).json({
        success: true,
        data: userWithoutPassword,
        message: 'User created successfully. Welcome email sent.',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get user by ID
router.get('/:id',
  [
    param('id').isUUID().withMessage('Valid user ID is required'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      
      const user = await UserService.findUserById(id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }
      
      // Remove password from response
      const { password, ...userWithoutPassword } = user;
      
      res.json({
        success: true,
        data: userWithoutPassword,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update user
router.put('/:id',
  [
    param('id').isUUID().withMessage('Valid user ID is required'),
    body('firstName').optional().isString().withMessage('First name must be a string'),
    body('lastName').optional().isString().withMessage('Last name must be a string'),
    body('phone').optional().isString().withMessage('Phone must be a string'),
    body('avatar').optional().isURL().withMessage('Avatar must be a valid URL'),
    body('role').optional().isIn(['super_admin', 'admin', 'manager', 'agent', 'viewer']).withMessage('Invalid role'),
    body('status').optional().isIn(['active', 'inactive', 'pending', 'suspended']).withMessage('Invalid status'),
    body('preferences').optional().isObject().withMessage('Preferences must be an object'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      const user = await UserService.updateUser(id, updateData);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }
      
      // Remove password from response
      const { password, ...userWithoutPassword } = user;
      
      res.json({
        success: true,
        data: userWithoutPassword,
        message: 'User updated successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get users by organization
router.get('/organization/:organizationId',
  [
    param('organizationId').isUUID().withMessage('Valid organization ID is required'),
    query('role').optional().isIn(['super_admin', 'admin', 'manager', 'agent', 'viewer']).withMessage('Invalid role'),
    query('status').optional().isIn(['active', 'inactive', 'pending', 'suspended']).withMessage('Invalid status'),
    query('search').optional().isString().withMessage('Search must be a string'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = req.params;
      const filters = req.query;
      
      const result = await UserService.getUsersByOrganization(organizationId, filters);
      
      // Remove passwords from response
      const usersWithoutPasswords = result.users.map(user => {
        const { password, ...userWithoutPassword } = user;
        return userWithoutPassword;
      });
      
      res.json({
        success: true,
        data: {
          users: usersWithoutPasswords,
          total: result.total,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send welcome email to existing user
router.post('/:id/welcome-email',
  [
    param('id').isUUID().withMessage('Valid user ID is required'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      
      const user = await UserService.findUserById(id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }
      
      const result = await EmailService.sendWelcomeEmail({
        email: user.email,
        name: user.name || user.firstName || 'User',
        dashboardUrl: `${process.env.FRONTEND_URL}/dashboard`,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
        message: 'Welcome email sent successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send password reset email
router.post('/password-reset',
  [
    body('email').isEmail().withMessage('Valid email is required'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      
      await UserService.sendPasswordReset(email);
      
      res.json({
        success: true,
        message: 'Password reset email sent if account exists',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Reset password
router.post('/password-reset/confirm',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('token').notEmpty().withMessage('Reset token is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, token, newPassword } = req.body;
      
      const success = await UserService.resetPassword(email, token, newPassword);
      
      if (!success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid reset token or user not found',
        });
      }
      
      res.json({
        success: true,
        message: 'Password reset successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Verify email
router.post('/verify-email',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('token').notEmpty().withMessage('Verification token is required'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, token } = req.body;
      
      const success = await UserService.verifyUserEmail(email, token);
      
      if (!success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid verification token or user not found',
        });
      }
      
      res.json({
        success: true,
        message: 'Email verified successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Resend verification email
router.post('/:id/resend-verification',
  [
    param('id').isUUID().withMessage('Valid user ID is required'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      
      const user = await UserService.findUserById(id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }
      
      if (user.emailVerified) {
        return res.status(400).json({
          success: false,
          message: 'Email is already verified',
        });
      }
      
      const verificationToken = crypto.randomBytes(32).toString('hex');
      
      await EmailService.sendVerificationEmail({
        email: user.email,
        name: user.name || user.firstName || 'User',
        verificationToken,
      });
      
      res.json({
        success: true,
        message: 'Verification email sent successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Test email configuration
router.get('/test/email-config',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const isConnected = await EmailService.testConnection();
      const configStatus = EmailService.getConfigStatus();
      
      res.json({
        success: true,
        data: {
          connected: isConnected,
          config: configStatus,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send test email
router.post('/test/send-email',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('name').optional().isString().withMessage('Name must be a string'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name = 'Test User' } = req.body;
      
      const result = await EmailService.sendWelcomeEmail({
        email,
        name,
        dashboardUrl: `${process.env.FRONTEND_URL}/dashboard`,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
        message: 'Test welcome email sent successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get user statistics
router.get('/stats/overview',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // This would typically query the database for user statistics
      const stats = {
        totalUsers: 0,
        activeUsers: 0,
        pendingUsers: 0,
        verifiedUsers: 0,
        usersByRole: {
          super_admin: 0,
          admin: 0,
          manager: 0,
          agent: 0,
          viewer: 0,
        },
        recentSignups: 0,
        emailStats: {
          totalSent: 0,
          totalDelivered: 0,
          totalFailed: 0,
        },
      };
      
      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
