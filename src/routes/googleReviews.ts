import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';
import { GoogleReviewsService } from '../services/googleReviewsService';
import { GoogleBusinessService } from '../services/googleBusinessService';
import { pubsubService } from '../services/pubsubService';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/google-reviews/status
 * Get Google Business Profile connection status
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const status = await GoogleReviewsService.getConnectionStatus(organizationId);
    res.json({ success: true, data: status });
  } catch (error: any) {
    console.error('Error getting Google Reviews status:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to get connection status' 
    });
  }
});

/**
 * GET /api/google-reviews/auth-url
 * Get Google Business Profile OAuth URL
 */
router.get('/auth-url', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const authUrl = GoogleBusinessService.generateAuthUrl(organizationId);
    res.json({ success: true, data: { authUrl } });
  } catch (error: any) {
    console.error('Error generating auth URL:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to generate auth URL' 
    });
  }
});

/**
 * GET /api/google-reviews/business-profiles
 * Get connected Google Business Profiles
 */
router.get('/business-profiles', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const businessProfiles = await GoogleReviewsService.getBusinessProfiles(organizationId);
    res.json({ success: true, data: businessProfiles });
  } catch (error: any) {
    console.error('Error fetching business profiles:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to fetch business profiles' 
    });
  }
});

/**
 * POST /api/google-reviews/sync
 * Sync reviews from Google Business Profile
 */
router.post('/sync', [
  body('accountId').notEmpty().withMessage('Account ID is required'),
  body('locationId').notEmpty().withMessage('Location ID is required'),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      message: 'Validation failed', 
      errors: errors.array() 
    });
  }

  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const { accountId, locationId } = req.body;
    const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
      organizationId,
      accountId,
      locationId
    );

    res.json({ success: true, data: syncResult });
  } catch (error: any) {
    console.error('Error syncing reviews:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to sync reviews' 
    });
  }
});

/**
 * GET /api/google-reviews/statistics
 * Get review statistics
 */
router.get('/statistics', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const statistics = await GoogleReviewsService.getReviewStatistics(organizationId);
    res.json({ success: true, data: statistics });
  } catch (error: any) {
    console.error('Error fetching review statistics:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to fetch statistics' 
    });
  }
});

/**
 * POST /api/google-reviews/:reviewId/respond
 * Respond to a Google review
 */
router.post('/:reviewId/respond', [
  param('reviewId').isUUID().withMessage('Review ID must be a valid UUID'),
  body('responseText').notEmpty().withMessage('Response text is required'),
  body('accountId').notEmpty().withMessage('Account ID is required'),
  body('locationId').notEmpty().withMessage('Location ID is required'),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      message: 'Validation failed', 
      errors: errors.array() 
    });
  }

  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const { reviewId } = req.params;
    const { responseText, accountId, locationId } = req.body;

    // Get the platform review ID from our database
    const { Review } = await import('../models/Review');
    const review = await Review.findOne({
      where: {
        id: reviewId,
        organizationId,
        platform: 'google',
      },
    });

    if (!review) {
      return res.status(404).json({ 
        success: false, 
        message: 'Review not found' 
      });
    }

    await GoogleReviewsService.respondToReview(
      organizationId,
      accountId,
      locationId,
      review.platformReviewId!,
      responseText
    );

    res.json({ 
      success: true, 
      message: 'Response posted successfully' 
    });
  } catch (error: any) {
    console.error('Error responding to review:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to respond to review' 
    });
  }
});

/**
 * GET /api/google-reviews/review-link
 * Generate Google Review link for customers
 */
router.get('/review-link', [
  query('locationId').optional().isString(),
], async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const { locationId } = req.query;
    const reviewLink = GoogleReviewsService.generateReviewLink(
      organizationId, 
      locationId as string
    );

    res.json({ success: true, data: { reviewLink } });
  } catch (error: any) {
    console.error('Error generating review link:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to generate review link' 
    });
  }
});

/**
 * GET /api/google-reviews/reviews
 * Get reviews with filtering and pagination
 */
router.get('/reviews', [
  query('platform').optional().isIn(['google', 'zomato', 'swiggy', 'instagram', 'internal']),
  query('sentiment').optional().isIn(['positive', 'negative', 'neutral']),
  query('rating').optional().isInt({ min: 1, max: 5 }),
  query('isResponded').optional().isBoolean(),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('sortBy').optional().isIn(['createdAt', 'rating', 'sentiment']),
  query('sortOrder').optional().isIn(['ASC', 'DESC']),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      message: 'Validation failed', 
      errors: errors.array() 
    });
  }

  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const {
      platform,
      sentiment,
      rating,
      isResponded,
      page = 1,
      pageSize = 20,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = req.query;

    const { Review } = await import('../models/Review');
    const { Customer } = await import('../models/Customer');

    const where: any = { organizationId };
    if (platform) where.platform = platform;
    if (sentiment) where.sentiment = sentiment;
    if (rating) where.rating = rating;
    if (isResponded !== undefined) where.isResponded = isResponded;

    const { count, rows } = await Review.findAndCountAll({
      where,
      include: [
        {
          model: Customer,
          as: 'customer',
          attributes: ['id', 'firstName', 'lastName', 'email', 'mobileNumber'],
          required: false,
        },
      ],
      limit: pageSize as number,
      offset: ((page as number) - 1) * (pageSize as number),
      order: [[sortBy as string, sortOrder as string]],
    });

    res.json({
      success: true,
      data: {
        reviews: rows,
        pagination: {
          totalItems: count,
          totalPages: Math.ceil(count / (pageSize as number)),
          currentPage: page as number,
          pageSize: pageSize as number,
        },
      },
    });
  } catch (error: any) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to fetch reviews' 
    });
  }
});

/**
 * GET /api/google-reviews/:reviewId
 * Get a specific review
 */
router.get('/:reviewId', [
  param('reviewId').isUUID().withMessage('Review ID must be a valid UUID'),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      message: 'Validation failed', 
      errors: errors.array() 
    });
  }

  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    const { reviewId } = req.params;

    const { Review } = await import('../models/Review');
    const { Customer } = await import('../models/Customer');

    const review = await Review.findOne({
      where: {
        id: reviewId,
        organizationId,
      },
      include: [
        {
          model: Customer,
          as: 'customer',
          attributes: ['id', 'firstName', 'lastName', 'email', 'mobileNumber'],
          required: false,
        },
      ],
    });

    if (!review) {
      return res.status(404).json({ 
        success: false, 
        message: 'Review not found' 
      });
    }

    res.json({ success: true, data: review });
  } catch (error: any) {
    console.error('Error fetching review:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to fetch review' 
    });
  }
});

// Route to setup webhook for a specific location
router.post('/accounts/:accountId/locations/:locationId/setup-webhook', [
  param('accountId').notEmpty().withMessage('Account ID is required'),
  param('locationId').notEmpty().withMessage('Location ID is required'),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }

  const organizationId = (req as AuthenticatedRequest).user?.orgId;
  if (!organizationId) {
    return res.status(403).json({ success: false, message: 'Organization ID not found' });
  }

  const { accountId, locationId } = req.params;

  try {
    await pubsubService.setupWebhook(organizationId, accountId, locationId);
    res.json({ success: true, message: 'Webhook setup successfully' });
  } catch (error: any) {
    console.error(`Error setting up webhook for location ${locationId}:`, error);
    res.status(500).json({ success: false, message: error.message || 'Failed to setup webhook' });
  }
});

// Route to remove webhook for a specific location
router.delete('/accounts/:accountId/locations/:locationId/remove-webhook', [
  param('accountId').notEmpty().withMessage('Account ID is required'),
  param('locationId').notEmpty().withMessage('Location ID is required'),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }

  const organizationId = (req as AuthenticatedRequest).user?.orgId;
  if (!organizationId) {
    return res.status(403).json({ success: false, message: 'Organization ID not found' });
  }

  const { accountId, locationId } = req.params;

  try {
    await pubsubService.removeWebhook(organizationId, accountId, locationId);
    res.json({ success: true, message: 'Webhook removed successfully' });
  } catch (error: any) {
    console.error(`Error removing webhook for location ${locationId}:`, error);
    res.status(500).json({ success: false, message: error.message || 'Failed to remove webhook' });
  }
});

// Route to get webhook status
router.get('/webhook-status', async (req: Request, res: Response) => {
  const organizationId = (req as AuthenticatedRequest).user?.orgId;
  if (!organizationId) {
    return res.status(403).json({ success: false, message: 'Organization ID not found' });
  }

  try {
    const subscriptionStatus = await pubsubService.getSubscriptionStatus();
    res.json({ success: true, data: subscriptionStatus });
  } catch (error: any) {
    console.error('Error getting webhook status:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to get webhook status' });
  }
});

// Route to publish test message
router.post('/accounts/:accountId/locations/:locationId/test-webhook', [
  param('accountId').notEmpty().withMessage('Account ID is required'),
  param('locationId').notEmpty().withMessage('Location ID is required'),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }

  const organizationId = (req as AuthenticatedRequest).user?.orgId;
  if (!organizationId) {
    return res.status(403).json({ success: false, message: 'Organization ID not found' });
  }

  const { accountId, locationId } = req.params;

  try {
    await pubsubService.publishTestMessage(organizationId, accountId, locationId);
    res.json({ success: true, message: 'Test message published successfully' });
  } catch (error: any) {
    console.error(`Error publishing test message for location ${locationId}:`, error);
    res.status(500).json({ success: false, message: error.message || 'Failed to publish test message' });
  }
});

export default router;
