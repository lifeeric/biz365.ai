import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth';
import { isAdmin } from '../middleware/adminAuth';
import feedbackService from '../services/feedbackService';
import reviewService from '../services/reviewService';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Apply authentication to all routes
router.use(authenticateToken);

/**
 * GET /api/feedback/templates
 * Get all feedback templates for organization
 */
router.get('/templates', async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const templates = await feedbackService.getFeedbackTemplates(organizationId);
    
    res.status(200).json({
      success: true,
      data: templates
    });
  } catch (error) {
    console.error('Error getting feedback templates:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * POST /api/feedback/templates
 * Create new feedback template
 */
router.post('/templates', [
  body('name').notEmpty().withMessage('Template name is required'),
  body('channels').isArray().withMessage('Channels must be an array'),
  body('ratingStyle').isIn(['stars', 'emoji', 'slider', 'thumbs']).withMessage('Invalid rating style'),
  body('theme').isObject().withMessage('Theme must be an object'),
  body('branding').isObject().withMessage('Branding must be an object'),
  body('questions').isArray().withMessage('Questions must be an array'),
  body('positiveActions').isObject().withMessage('Positive actions must be an object'),
  body('negativeActions').isObject().withMessage('Negative actions must be an object'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const template = await feedbackService.createFeedbackTemplate({
      ...req.body,
      organizationId
    });
    
    res.status(201).json({
      success: true,
      data: template
    });
  } catch (error) {
    console.error('Error creating feedback template:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * PUT /api/feedback/templates/:id
 * Update feedback template
 */
router.put('/templates/:id', [
  param('id').isUUID().withMessage('Invalid template ID'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;
    const templateId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const template = await feedbackService.updateFeedbackTemplate(templateId, organizationId, req.body);
    
    res.status(200).json({
      success: true,
      data: template
    });
  } catch (error) {
    console.error('Error updating feedback template:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * DELETE /api/feedback/templates/:id
 * Delete feedback template
 */
router.delete('/templates/:id', [
  param('id').isUUID().withMessage('Invalid template ID'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;
    const templateId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    await feedbackService.deleteFeedbackTemplate(templateId, organizationId);
    
    res.status(200).json({
      success: true,
      message: 'Template deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting feedback template:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * POST /api/feedback/trigger
 * Manually trigger feedback request
 */
router.post('/trigger', [
  body('customerId').optional().isUUID().withMessage('Invalid customer ID'),
  body('transactionId').optional().isUUID().withMessage('Invalid transaction ID'),
  body('customerPhone').optional().isMobilePhone('any').withMessage('Invalid phone number'),
  body('customerEmail').optional().isEmail().withMessage('Invalid email'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    await feedbackService.triggerFeedback({
      ...req.body,
      organizationId
    });
    
    res.status(200).json({
      success: true,
      message: 'Feedback request triggered successfully'
    });
  } catch (error) {
    console.error('Error triggering feedback:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * POST /api/feedback/submit
 * Submit feedback from customer
 */
router.post('/submit', [
  body('templateId').isUUID().withMessage('Invalid template ID'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('answers').isObject().withMessage('Answers must be an object'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const result = await feedbackService.submitFeedback(req.body);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * GET /api/feedback/analytics
 * Get feedback analytics
 */
router.get('/analytics', [
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  query('channel').optional().isIn(['sms', 'whatsapp', 'email', 'in_app']).withMessage('Invalid channel'),
  query('sentiment').optional().isIn(['positive', 'negative', 'neutral']).withMessage('Invalid sentiment'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const analytics = await feedbackService.getFeedbackAnalytics(organizationId, req.query);
    
    res.status(200).json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error getting feedback analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * GET /api/feedback/template/:id
 * Get feedback form for customer
 */
router.get('/template/:id', [
  param('id').isUUID().withMessage('Invalid template ID'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const templateId = req.params.id;
    const template = await feedbackService.getFeedbackTemplate(templateId);
    
    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: template
    });
  } catch (error) {
    console.error('Error getting feedback template:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

export default router;
