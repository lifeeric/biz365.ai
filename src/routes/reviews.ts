import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth';
import { isAdmin } from '../middleware/adminAuth';
import reviewService from '../services/reviewService';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Apply authentication to all routes
router.use(authenticateToken);

/**
 * GET /api/reviews/dashboard
 * Get unified review dashboard data
 */
router.get('/dashboard', [
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  query('platform').optional().isIn(['google', 'zomato', 'swiggy', 'instagram', 'internal']).withMessage('Invalid platform'),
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

    const dashboard = await reviewService.getReviewDashboard(organizationId, req.query);
    
    res.status(200).json({
      success: true,
      data: dashboard
    });
  } catch (error) {
    console.error('Error getting review dashboard:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * GET /api/reviews
 * Get all reviews with filters
 */
router.get('/', [
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  query('platform').optional().isIn(['google', 'zomato', 'swiggy', 'instagram', 'internal']).withMessage('Invalid platform'),
  query('sentiment').optional().isIn(['positive', 'negative', 'neutral']).withMessage('Invalid sentiment'),
  query('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Invalid rating'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid limit'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Invalid offset'),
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

    const reviews = await reviewService.getReviews(organizationId, req.query);
    
    res.status(200).json({
      success: true,
      data: reviews
    });
  } catch (error) {
    console.error('Error getting reviews:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * GET /api/reviews/pending-response
 * Get reviews requiring response
 */
router.get('/pending-response', async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const organizationId = authReq.user?.orgId;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const reviews = await reviewService.getReviewsRequiringResponse(organizationId);
    
    res.status(200).json({
      success: true,
      data: reviews
    });
  } catch (error) {
    console.error('Error getting pending reviews:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * POST /api/reviews/:id/respond
 * Respond to a review
 */
router.post('/:id/respond', [
  param('id').isUUID().withMessage('Invalid review ID'),
  body('responseText').notEmpty().withMessage('Response text is required'),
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
    const reviewId = req.params.id;
    const responseText = req.body.responseText;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    await reviewService.respondToReview(reviewId, responseText, organizationId);
    
    res.status(200).json({
      success: true,
      message: 'Response posted successfully'
    });
  } catch (error) {
    console.error('Error responding to review:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * POST /api/reviews/sync
 * Sync external reviews (Admin only)
 */
router.post('/sync', [
  isAdmin,
  body('platform').isIn(['google', 'zomato', 'swiggy', 'instagram']).withMessage('Invalid platform'),
  body('reviews').isArray().withMessage('Reviews must be an array'),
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

    await reviewService.syncExternalReviews(organizationId, req.body.reviews);
    
    res.status(200).json({
      success: true,
      message: 'Reviews synced successfully'
    });
  } catch (error) {
    console.error('Error syncing reviews:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * GET /api/reviews/:id
 * Get specific review
 */
router.get('/:id', [
  param('id').isUUID().withMessage('Invalid review ID'),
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
    const reviewId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const review = await reviewService.getReview(reviewId, organizationId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        error: 'Review not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: review
    });
  } catch (error) {
    console.error('Error getting review:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * PUT /api/reviews/:id
 * Update review (Admin only)
 */
router.put('/:id', [
  isAdmin,
  param('id').isUUID().withMessage('Invalid review ID'),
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
    const reviewId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const review = await reviewService.updateReview(reviewId, organizationId, req.body);
    
    res.status(200).json({
      success: true,
      data: review
    });
  } catch (error) {
    console.error('Error updating review:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * DELETE /api/reviews/:id
 * Delete review (Admin only)
 */
router.delete('/:id', [
  isAdmin,
  param('id').isUUID().withMessage('Invalid review ID'),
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
    const reviewId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    await reviewService.deleteReview(reviewId, organizationId);
    
    res.status(200).json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting review:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

export default router;