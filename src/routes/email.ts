import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query } from 'express-validator';
import EmailService from '../services/emailService';
import { validateRequest } from '../middleware/validateRequest';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Test email configuration
router.get('/test-config',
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

// Send welcome email
router.post('/welcome',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('name').notEmpty().withMessage('Name is required'),
    body('dashboardUrl').optional().isURL().withMessage('Valid dashboard URL is required'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name, dashboardUrl } = req.body;
      
      const result = await EmailService.sendWelcomeEmail({
        email,
        name,
        dashboardUrl,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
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
    body('name').notEmpty().withMessage('Name is required'),
    body('resetToken').notEmpty().withMessage('Reset token is required'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name, resetToken } = req.body;
      
      const result = await EmailService.sendPasswordResetEmail({
        email,
        name,
        resetToken,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send verification email
router.post('/verification',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('name').notEmpty().withMessage('Name is required'),
    body('verificationToken').notEmpty().withMessage('Verification token is required'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name, verificationToken } = req.body;
      
      const result = await EmailService.sendVerificationEmail({
        email,
        name,
        verificationToken,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send notification email
router.post('/notification',
  [
    body('to').custom((value) => {
      if (typeof value === 'string') {
        return EmailService.validateEmail(value);
      }
      if (Array.isArray(value)) {
        return value.every(email => EmailService.validateEmail(email));
      }
      return false;
    }).withMessage('Valid email address(es) required'),
    body('subject').notEmpty().withMessage('Subject is required'),
    body('content').notEmpty().withMessage('Content is required'),
    body('actionUrl').optional().isURL().withMessage('Valid action URL is required'),
    body('actionText').optional().isString().withMessage('Action text must be a string'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { to, subject, content, actionUrl, actionText } = req.body;
      
      const result = await EmailService.sendNotificationEmail({
        to,
        subject,
        content,
        actionUrl,
        actionText,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send custom email
router.post('/send',
  [
    body('to').custom((value) => {
      if (typeof value === 'string') {
        return EmailService.validateEmail(value);
      }
      if (Array.isArray(value)) {
        return value.every(email => EmailService.validateEmail(email));
      }
      return false;
    }).withMessage('Valid email address(es) required'),
    body('subject').notEmpty().withMessage('Subject is required'),
    body('html').notEmpty().withMessage('HTML content is required'),
    body('text').optional().isString().withMessage('Text content must be a string'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { to, subject, html, text, attachments, trackingPixel, unsubscribeUrl } = req.body;
      
      const result = await EmailService.sendEmail({
        to,
        subject,
        html,
        text,
        attachments,
        trackingPixel,
        unsubscribeUrl,
      });
      
      res.json({
        success: true,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Send bulk emails
router.post('/bulk',
  [
    body('emails').isArray({ min: 1 }).withMessage('Emails array is required'),
    body('emails.*.to').custom((value) => {
      if (typeof value === 'string') {
        return EmailService.validateEmail(value);
      }
      if (Array.isArray(value)) {
        return value.every(email => EmailService.validateEmail(email));
      }
      return false;
    }).withMessage('Valid email address(es) required'),
    body('emails.*.subject').notEmpty().withMessage('Subject is required'),
    body('emails.*.html').notEmpty().withMessage('HTML content is required'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { emails } = req.body;
      
      const result = await EmailService.sendBulkEmails(emails);
      
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Track email opens (tracking pixel)
router.get('/track/:trackingId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { trackingId } = req.params;
      
      // Log the email open event
      console.log(`Email opened - Tracking ID: ${trackingId}`);
      
      // Return a 1x1 transparent pixel
      const pixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'base64'
      );
      
      res.set({
        'Content-Type': 'image/png',
        'Content-Length': pixel.length,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      });
      
      res.send(pixel);
    } catch (error) {
      next(error);
    }
  }
);

// Get email statistics
router.get('/stats',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await EmailService.getEmailStats();
      
      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Validate email address
router.post('/validate',
  [
    body('email').isEmail().withMessage('Valid email is required'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      const isValid = EmailService.validateEmail(email);
      
      res.json({
        success: true,
        data: {
          email,
          valid: isValid,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get email templates
router.get('/templates',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // This would typically fetch from a database
      const templates = [
        {
          id: 'welcome',
          name: 'Welcome Email',
          subject: 'Welcome to Biz365! 🎉',
          description: 'Sent when a new user signs up',
          variables: ['name', 'PRIMARY_CTA_URL', 'POLICY_URL', 'TERMS_URL', 'CONTACT_URL'],
        },
        {
          id: 'password-reset',
          name: 'Password Reset',
          subject: 'Reset Your Biz365 Password',
          description: 'Sent when a user requests password reset',
          variables: ['name', 'resetUrl'],
        },
        {
          id: 'verification',
          name: 'Email Verification',
          subject: 'Verify Your Biz365 Email',
          description: 'Sent to verify user email address',
          variables: ['name', 'verificationUrl'],
        },
        {
          id: 'notification',
          name: 'Notification',
          subject: 'Biz365 Notification',
          description: 'General notification template',
          variables: ['subject', 'content', 'actionUrl', 'actionText'],
        },
      ];
      
      res.json({
        success: true,
        data: templates,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get email template by ID
router.get('/templates/:templateId',
  [
    param('templateId').notEmpty().withMessage('Template ID is required'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { templateId } = req.params;
      
      // This would typically fetch from a database
      const templates: Record<string, any> = {
        welcome: {
          id: 'welcome',
          name: 'Welcome Email',
          subject: 'Welcome to Biz365! 🎉',
          description: 'Sent when a new user signs up',
          variables: ['name', 'PRIMARY_CTA_URL', 'POLICY_URL', 'TERMS_URL', 'CONTACT_URL'],
          html: '', // Would load from file or database
        },
        'password-reset': {
          id: 'password-reset',
          name: 'Password Reset',
          subject: 'Reset Your Biz365 Password',
          description: 'Sent when a user requests password reset',
          variables: ['name', 'resetUrl'],
          html: '', // Would load from file or database
        },
      };
      
      const template = templates[templateId];
      
      if (!template) {
        return res.status(404).json({
          success: false,
          message: 'Template not found',
        });
      }
      
      res.json({
        success: true,
        data: template,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update email template
router.put('/templates/:templateId',
  [
    param('templateId').notEmpty().withMessage('Template ID is required'),
    body('name').optional().notEmpty().withMessage('Template name cannot be empty'),
    body('subject').optional().notEmpty().withMessage('Subject cannot be empty'),
    body('html').optional().notEmpty().withMessage('HTML content cannot be empty'),
    body('variables').optional().isArray().withMessage('Variables must be an array'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { templateId } = req.params;
      const updateData = req.body;
      
      // This would typically update in a database
      console.log(`Updating template ${templateId}:`, updateData);
      
      res.json({
        success: true,
        data: {
          id: templateId,
          ...updateData,
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Test email sending
router.post('/test',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('name').optional().isString().withMessage('Name must be a string'),
  ],
  validateRequest,
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name = 'Test User' } = req.body;
      
      // Send a test welcome email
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
          message: 'Test email sent successfully',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
