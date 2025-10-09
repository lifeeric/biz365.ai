import { Router, Request, Response } from 'express';
import { GoogleBusinessService } from '../services/googleBusinessService';
import { AIService } from '../services/aiService';
import { authenticateToken } from '../middleware/auth';
import { runtimeEnv } from '../config/runtimeEnv';
import { pool } from '../db/database';
import crypto from 'crypto';

const router = Router();

// Middleware to add request ID for better debugging
const addRequestId = (req: Request, res: Response, next: any) => {
  const requestId = crypto.randomUUID();
  (req as any).requestId = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
};

// Apply request ID middleware to all routes
router.use(addRequestId);

// Simple in-memory cache for Google Business API responses
const cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

// Cache TTL: 5 minutes for accounts, 10 minutes for other data
const CACHE_TTL = {
  accounts: 5 * 60 * 1000, // 5 minutes
  locations: 10 * 60 * 1000, // 10 minutes
  reviews: 10 * 60 * 1000, // 10 minutes
};

// Helper function to get cached data
function getCachedData(key: string): any | null {
  const cached = cache.get(key);
  if (!cached) return null;
  
  const now = Date.now();
  if (now - cached.timestamp > cached.ttl) {
    cache.delete(key);
    return null;
  }
  
  return cached.data;
}

// Helper function to set cached data
function setCachedData(key: string, data: any, ttl: number): void {
  cache.set(key, {
    data,
    timestamp: Date.now(),
    ttl
  });
}

// Simple in-memory throttling for Google Business API calls
const throttleMap = new Map<string, { count: number; resetTime: number }>();
const THROTTLE_LIMIT = 5; // 5 requests per 10 seconds per org
const THROTTLE_WINDOW = 10 * 1000; // 10 seconds

// Helper function to check and update throttle
function checkThrottle(organizationId: string): boolean {
  const now = Date.now();
  const throttleKey = `gbp_throttle:${organizationId}`;
  const throttle = throttleMap.get(throttleKey);
  
  if (!throttle || now > throttle.resetTime) {
    // Reset throttle window
    throttleMap.set(throttleKey, {
      count: 1,
      resetTime: now + THROTTLE_WINDOW
    });
    return true;
  }
  
  if (throttle.count >= THROTTLE_LIMIT) {
    console.log(`Throttling Google Business API calls for org ${organizationId} (${throttle.count}/${THROTTLE_LIMIT})`);
    return false;
  }
  
  throttle.count++;
  return true;
}

/**
 * Handle OPTIONS requests for CORS preflight
 */
router.options('/connect', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, X-Requested-With');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.sendStatus(204);
});

router.options('/accounts', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, X-Requested-With');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.sendStatus(204);
});

router.options('/status', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, X-Requested-With');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.sendStatus(204);
});

/**
 * Check Google Business connection status (no auth required for status check)
 * GET /api/google-business/status
 */
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Check if Google Business account exists
    const accountResult = await pool.query(`
      SELECT id, organization_id, account_name, created_at
      FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);

    const isConnected = accountResult.rows.length > 0;
    
    res.json({
      success: true,
      connected: isConnected,
      account: isConnected ? accountResult.rows[0] : null
    });
  } catch (error) {
    console.error('Google Business status error:', error);
    res.status(500).json({ 
      error: 'Failed to check Google Business status',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Initiate Google Business Profile OAuth
 * GET /api/google-business/connect
 */
router.get('/connect', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const authUrl = GoogleBusinessService.generateAuthUrl(organizationId);
    
    res.json({
      success: true,
      authUrl,
      message: 'Redirect to this URL to connect Google Business Profile'
    });
  } catch (error) {
    console.error('Google Business connect error:', error);
    res.status(500).json({ 
      error: 'Failed to generate Google Business auth URL',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Handle Google Business Profile OAuth callback
 * GET /oauth/google/callback?type=business
 */
router.get('/callback', async (req: Request, res: Response) => {
  try {
    const { code, state, error } = req.query;

    if (error) {
      console.error('Google Business OAuth error:', error);
      return res.redirect(`${runtimeEnv.appUrl}/dashboard?error=google_business_auth_failed`);
    }

    if (!code || !state) {
      return res.redirect(`${runtimeEnv.appUrl}/dashboard?error=missing_auth_params`);
    }

    // Parse organizationId from state parameter
    const raw = String(state || '');
    const organizationId = raw.replace(/^business_/, ''); // strip any prefix
    if (!organizationId) {
      console.error('Missing organizationId in state parameter');
      return res.redirect(`${runtimeEnv.appUrl}/dashboard?error=missing_organization_id`);
    }
    
    // Exchange code for tokens
    await GoogleBusinessService.exchangeCodeForToken(code as string, organizationId);
    
    // Redirect to dashboard with success message
    res.redirect(`${runtimeEnv.appUrl}/dashboard?google_business_connected=true`);
  } catch (error) {
    console.error('Google Business callback error:', error);
    res.redirect(`${runtimeEnv.appUrl}/dashboard?error=google_business_connection_failed`);
  }
});

/**
 * Check if Google Business is connected
 * GET /api/google-business/status
 */
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const isConnected = await GoogleBusinessService.isConnected(organizationId);
    
    res.json({
      success: true,
      connected: isConnected
    });
  } catch (error) {
    console.error('Google Business status error:', error);
    res.status(500).json({ 
      error: 'Failed to check Google Business status',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get Google Business accounts
 * GET /api/google-business/accounts
 */
router.get('/accounts', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Check throttle first
    if (!checkThrottle(organizationId)) {
      return res.status(429).json({
        code: 'GBP_THROTTLED',
        message: 'Too many Google Business API requests. Please wait a moment before trying again.',
        details: `Rate limit: ${THROTTLE_LIMIT} requests per ${THROTTLE_WINDOW / 1000} seconds`
      });
    }

    // Check cache first
    const cacheKey = `gbp:accounts:${organizationId}`;
    const cachedData = getCachedData(cacheKey);
    if (cachedData) {
      console.log(`📦 [${(req as any).requestId}] Returning cached Google Business accounts for org ${organizationId}`);
      return res.json({
        success: true,
        accounts: cachedData,
        cached: true
      });
    }

    // Check if Google Business account exists
    const accountResult = await pool.query(`
      SELECT id, access_token, refresh_token 
      FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);

    if (accountResult.rows.length === 0) {
      return res.status(428).json({ 
        code: 'GBP_NOT_CONNECTED',
        message: 'Google Business Profile not connected. Please connect your account first.'
      });
    }

    const account = accountResult.rows[0];
    if (!account.refresh_token) {
      return res.status(428).json({ 
        code: 'GBP_NO_REFRESH_TOKEN',
        message: 'Google Business Profile connection expired. Please reconnect your account.'
      });
    }

    const accounts = await GoogleBusinessService.getAccounts(organizationId);
    
    // Cache the result
    setCachedData(cacheKey, accounts, CACHE_TTL.accounts);
    console.log(`💾 [${(req as any).requestId}] Cached Google Business accounts for org ${organizationId}`);
    
    res.json({
      success: true,
      accounts
    });
  } catch (error) {
    console.error(`[${(req as any).requestId}] Google Business accounts error:`, error);
    
    // Handle specific Google API errors with detailed logging
    if (error instanceof Error) {
      const errorMessage = error.message.toLowerCase();
      
      if (errorMessage.includes('401') || errorMessage.includes('unauthorized')) {
        console.log('🔑 Google Business API: Unauthorized - token may be expired');
        return res.status(401).json({ 
          code: 'GBP_UNAUTHORIZED',
          message: 'Google Business Profile authorization expired. Please reconnect your account.',
          details: 'The access token has expired or is invalid. Please reconnect your Google Business Profile.'
        });
      }
      
      if (errorMessage.includes('403') || errorMessage.includes('forbidden')) {
        console.log('🚫 Google Business API: Forbidden - insufficient permissions');
        return res.status(403).json({ 
          code: 'GBP_FORBIDDEN',
          message: 'Insufficient permissions for Google Business Profile. Please check your account permissions.',
          details: 'The account does not have the required permissions for Google Business Profile API.'
        });
      }
      
      if (errorMessage.includes('400') || errorMessage.includes('invalid_grant')) {
        console.log('🔄 Google Business API: Invalid grant - refresh token expired');
        return res.status(400).json({ 
          code: 'GBP_INVALID_GRANT',
          message: 'Invalid Google Business Profile credentials. Please reconnect your account.',
          details: 'The refresh token has expired. Please reconnect your Google Business Profile.'
        });
      }
      
      if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
        console.log('⏰ Google Business API: Rate Limited - quota exceeded');
        return res.status(429).json({ 
          code: 'GBP_RATE_LIMITED',
          message: 'Google Business Profile API rate limit exceeded. Please try again later.',
          details: 'You have exceeded the API rate limit. Please wait a few minutes before trying again.'
        });
      }
      
      if (errorMessage.includes('failed to fetch')) {
        console.log('🌐 Google Business API: Network error - API may be unavailable');
        return res.status(503).json({ 
          code: 'GBP_SERVICE_UNAVAILABLE',
          message: 'Google Business Profile service is temporarily unavailable.',
          details: 'Unable to reach Google Business Profile API. Please try again later.'
        });
      }
    }
    
    // Generic error response with detailed logging
    console.log('💥 Google Business API: Unexpected error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch Google Business accounts',
      details: error instanceof Error ? error.message : String(error),
      code: 'GBP_UNKNOWN_ERROR'
    });
  }
});

/**
 * Get business locations for an account
 * GET /api/google-business/locations?accountId=xxx
 */
router.get('/locations', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!accountId) {
      return res.status(400).json({ error: 'Account ID is required' });
    }

    const locations = await GoogleBusinessService.getLocations(organizationId, accountId as string);
    
    res.json({
      success: true,
      locations
    });
  } catch (error) {
    console.error('Google Business locations error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business locations',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get reviews for a location (legacy endpoint)
 * GET /api/google-business/reviews/legacy?accountId=xxx&locationId=xxx
 */
router.get('/reviews/legacy', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!accountId || !locationId) {
      return res.status(400).json({ error: 'Account ID and Location ID are required' });
    }

    const reviews = await GoogleBusinessService.getReviews(
      organizationId, 
      accountId as string, 
      locationId as string
    );
    
    res.json({
      success: true,
      reviews
    });
  } catch (error) {
    console.error('Google Business reviews error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch reviews',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get review statistics
 * GET /api/google-business/reviews/stats?accountId=xxx&locationId=xxx
 */
router.get('/reviews/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!accountId || !locationId) {
      return res.status(400).json({ error: 'Account ID and Location ID are required' });
    }

    const stats = await GoogleBusinessService.getReviewStats(
      organizationId, 
      accountId as string, 
      locationId as string
    );
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Google Business review stats error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch review statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Respond to a review
 * POST /api/google-business/reviews/:reviewId/respond
 */
router.post('/reviews/:reviewId/respond', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { reviewId } = req.params;
    const { accountId, locationId, comment } = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!accountId || !locationId || !comment) {
      return res.status(400).json({ error: 'Account ID, Location ID, and comment are required' });
    }

    await GoogleBusinessService.respondToReview(
      organizationId,
      accountId,
      locationId,
      reviewId,
      comment
    );
    
    res.json({
      success: true,
      message: 'Review response posted successfully'
    });
  } catch (error) {
    console.error('Google Business review response error:', error);
    res.status(500).json({ 
      error: 'Failed to respond to review',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get business performance metrics
 * GET /api/google-business/performance?accountId=xxx&locationId=xxx&dateRange=week
 */
router.get('/performance', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId, dateRange = 'week' } = req.query;
    
    if (!organizationId || !accountId || !locationId) {
      return res.status(400).json({ error: 'Organization ID, Account ID, and Location ID are required' });
    }

    const metrics = await GoogleBusinessService.getPerformanceMetrics(
      organizationId, 
      accountId as string, 
      locationId as string
    );
    
    res.json({
      success: true,
      metrics
    });
  } catch (error) {
    console.error('Google Business performance error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch performance metrics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get business verification status
 * GET /api/google-business/verification?accountId=xxx&locationId=xxx
 */
router.get('/verification', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId } = req.query;
    
    if (!organizationId || !accountId || !locationId) {
      return res.status(400).json({ error: 'Organization ID, Account ID, and Location ID are required' });
    }

    const verification = await GoogleBusinessService.getVerificationStatus(
      organizationId, 
      accountId as string, 
      locationId as string
    );
    
    res.json({
      success: true,
      verification
    });
  } catch (error) {
    console.error('Google Business verification error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch verification status',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get business insights
 * GET /api/google-business/insights?accountId=xxx&locationId=xxx&dateRange=week
 */
router.get('/insights', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId, dateRange = 'week' } = req.query;
    
    if (!organizationId || !accountId || !locationId) {
      return res.status(400).json({ error: 'Organization ID, Account ID, and Location ID are required' });
    }

    const insights = await GoogleBusinessService.getBusinessInsights(
      organizationId, 
      accountId as string, 
      locationId as string
    );
    
    res.json({
      success: true,
      insights
    });
  } catch (error) {
    console.error('Google Business insights error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business insights',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Update business information
 * PATCH /api/google-business/info?accountId=xxx&locationId=xxx
 */
router.patch('/info', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId } = req.query;
    const updates = req.body;
    
    if (!organizationId || !accountId || !locationId) {
      return res.status(400).json({ error: 'Organization ID, Account ID, and Location ID are required' });
    }

    await GoogleBusinessService.updateBusinessInfo(
      organizationId, 
      accountId as string, 
      updates
    );
    
    res.json({
      success: true,
      message: 'Business information updated successfully'
    });
  } catch (error) {
    console.error('Google Business update info error:', error);
    res.status(500).json({ 
      error: 'Failed to update business information',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get location details with Maps integration
 * GET /api/google-business/location-details?accountId=xxx&locationId=xxx
 */
router.get('/location-details', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId } = req.query;
    
    if (!organizationId || !accountId || !locationId) {
      return res.status(400).json({ error: 'Organization ID, Account ID, and Location ID are required' });
    }

    const locationDetails = await GoogleBusinessService.getLocationDetails(
      organizationId, 
      accountId as string
    );
    
    res.json({
      success: true,
      location: locationDetails
    });
  } catch (error) {
    console.error('Google Business location details error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch location details',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Setup webhook for real-time updates
 * POST /api/google-business/webhook?accountId=xxx&locationId=xxx
 */
router.post('/webhook', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { accountId, locationId } = req.query;
    
    if (!organizationId || !accountId || !locationId) {
      return res.status(400).json({ error: 'Organization ID, Account ID, and Location ID are required' });
    }

    await GoogleBusinessService.setupWebhook(
      accountId as string, 
      locationId as string
    );
    
    res.json({
      success: true,
      message: 'Webhook setup successfully'
    });
  } catch (error) {
    console.error('Google Business webhook setup error:', error);
    res.status(500).json({ 
      error: 'Failed to setup webhook',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Refresh Google Business token
 * POST /api/google-business/refresh-token
 */
router.post('/refresh-token', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const success = await GoogleBusinessService.refreshAccessToken(organizationId, 'dummy-token');
    
    res.json({
      success,
      message: success ? 'Token refreshed successfully' : 'Failed to refresh token'
    });
  } catch (error) {
    console.error('Google Business token refresh error:', error);
    res.status(500).json({ 
      error: 'Failed to refresh token',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Disconnect Google Business account
 * DELETE /api/google-business/disconnect
 */
router.delete('/disconnect', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    await GoogleBusinessService.disconnect(organizationId);
    
    res.json({
      success: true,
      message: 'Google Business account disconnected successfully'
    });
  } catch (error) {
    console.error('Google Business disconnect error:', error);
    res.status(500).json({ 
      error: 'Failed to disconnect Google Business account',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Generate AI draft reply for a review
 * POST /api/google-business/reviews/:reviewId/draft-reply
 */
router.post('/reviews/:reviewId/draft-reply', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { reviewId } = req.params;
    const { tone = 'auto' } = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Get the review details from the database
    const reviewResult = await pool.query(`
      SELECT 
        r.id,
        r.rating,
        r.content as review_text,
        r.reviewer_name,
        b.name as business_name,
        r.platform
      FROM app.reviews r
      JOIN app.businesses b ON r.establishment_id = b.id
      WHERE r.id = $1 AND b.organization_id = $2
    `, [reviewId, organizationId]);

    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found or not authorized' });
    }

    const review = reviewResult.rows[0];
    
    // Generate draft reply based on review content
    const draft = generateDraftReply(review, tone);
    
    res.json({
      success: true,
      draft
    });
  } catch (error) {
    console.error('Draft reply generation error:', error);
    res.status(500).json({ 
      error: 'Failed to generate draft reply',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Generate a draft reply based on review content
 */
function generateDraftReply(review: any, tone: string): string {
  const { rating, review_text, reviewer_name, business_name, platform } = review;
  
  // Determine tone-specific templates
  const templates = {
    formal: {
      positive: `Dear ${reviewer_name || 'Valued Customer'},\n\nThank you for taking the time to share your ${rating}-star review of ${business_name}. We are delighted to hear about your positive experience and appreciate your kind words.\n\nYour feedback is invaluable to us and helps us continue to provide excellent service. We look forward to serving you again soon.\n\nBest regards,\nThe ${business_name} Team`,
      neutral: `Dear ${reviewer_name || 'Valued Customer'},\n\nThank you for your ${rating}-star review of ${business_name}. We appreciate you taking the time to share your feedback.\n\nWe are committed to providing the best possible experience for our customers. If you have any specific suggestions for improvement, we would love to hear from you directly.\n\nBest regards,\nThe ${business_name} Team`,
      negative: `Dear ${reviewer_name || 'Valued Customer'},\n\nThank you for your ${rating}-star review of ${business_name}. We sincerely apologize that your experience did not meet your expectations.\n\nWe take all feedback seriously and would appreciate the opportunity to discuss your concerns directly. Please contact us so we can work towards resolving any issues.\n\nBest regards,\nThe ${business_name} Team`
    },
    friendly: {
      positive: `Hi ${reviewer_name || 'there'}!\n\nWow, thank you so much for the amazing ${rating}-star review! 😊 We're thrilled to hear you had such a great experience at ${business_name}.\n\nYour kind words really make our day and motivate us to keep doing what we do best. We can't wait to see you again soon!\n\nThanks again!\nThe ${business_name} Team`,
      neutral: `Hi ${reviewer_name || 'there'}!\n\nThanks for the ${rating}-star review! We really appreciate you taking the time to share your thoughts about ${business_name}.\n\nWe're always working to improve, so if you have any suggestions or feedback, we'd love to hear from you!\n\nHope to see you again soon!\nThe ${business_name} Team`,
      negative: `Hi ${reviewer_name || 'there'}!\n\nThank you for the ${rating}-star review. We're really sorry to hear that your experience at ${business_name} wasn't what you expected.\n\nWe'd love to make this right! Please reach out to us directly so we can chat about what happened and see how we can improve.\n\nThanks for giving us another chance!\nThe ${business_name} Team`
    },
    auto: {
      positive: `Thank you for your wonderful ${rating}-star review, ${reviewer_name || 'Valued Customer'}! We're so happy to hear about your great experience at ${business_name}.\n\nYour feedback means the world to us and helps us continue providing excellent service. We look forward to welcoming you back soon!\n\nBest regards,\nThe ${business_name} Team`,
      neutral: `Thank you for your ${rating}-star review, ${reviewer_name || 'Valued Customer'}! We appreciate you taking the time to share your feedback about ${business_name}.\n\nWe're always striving to improve our service, so if you have any suggestions, we'd love to hear them!\n\nThanks again,\nThe ${business_name} Team`,
      negative: `Thank you for your ${rating}-star review, ${reviewer_name || 'Valued Customer'}. We're sorry to hear that your experience at ${business_name} didn't meet your expectations.\n\nWe take all feedback seriously and would appreciate the opportunity to make this right. Please contact us directly so we can address your concerns.\n\nBest regards,\nThe ${business_name} Team`
    }
  };

  // Determine sentiment based on rating
  let sentiment = 'neutral';
  if (rating >= 4) sentiment = 'positive';
  else if (rating <= 2) sentiment = 'negative';

  // Get the appropriate template
  const template = templates[tone as keyof typeof templates] || templates.auto;
  const draft = template[sentiment as keyof typeof template];

  return draft;
}

/**
 * Get business profile details
 * GET /api/google-business/profile/:businessId
 */
router.get('/profile/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Get business profile from Google API
    const profile = await GoogleBusinessService.getBusinessProfile(organizationId, businessId);
    
    res.json({
      success: true,
      profile
    });
  } catch (error) {
    console.error('Error fetching business profile:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business profile',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Update business profile
 * PUT /api/google-business/profile/:businessId
 */
router.put('/profile/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    const updates = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const success = await GoogleBusinessService.updateBusinessInfo(organizationId, businessId, updates);
    
    res.json({
      success,
      message: success ? 'Business profile updated successfully' : 'Failed to update business profile'
    });
  } catch (error) {
    console.error('Error updating business profile:', error);
    res.status(500).json({ 
      error: 'Failed to update business profile',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get reviews for a business
 * GET /api/google-business/reviews/:businessId
 */
router.get('/reviews/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    const { limit = 50, offset = 0, rating } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const reviews = await GoogleBusinessService.fetchGoogleReviews(organizationId, businessId, {
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
      rating: rating ? parseInt(rating as string) : undefined
    });
    
    res.json({
      success: true,
      reviews
    });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ 
      error: 'Failed to fetch reviews',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Generate Google Business Profile OAuth URL
 * GET /api/google-business/oauth/url
 */
router.get('/oauth/url', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Generate OAuth URL using the service
    const authUrl = GoogleBusinessService.generateAuthUrl(organizationId);
    
    res.json({
      success: true,
      authUrl
    });
  } catch (error) {
    console.error('Error generating OAuth URL:', error);
    res.status(500).json({ 
      error: 'Failed to generate OAuth URL',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Handle Google Business Profile OAuth callback
 * GET /api/google-business/oauth/callback
 */
router.get('/oauth/callback', async (req: Request, res: Response) => {
  try {
    const { code, state, error: oauthError } = req.query;
    
    // Handle OAuth errors from Google
    if (oauthError) {
      console.error('OAuth error from Google:', oauthError);
      return res.redirect(`${runtimeEnv.appUrl}/biztag?error=oauth_${oauthError}`);
    }
    
    if (!code || !state) {
      console.error('Missing code or state in OAuth callback');
      return res.redirect(`${runtimeEnv.appUrl}/biztag?error=oauth_failed`);
    }

    console.log('OAuth callback received:', { code: code.toString().substring(0, 10) + '...', state });

    // The state parameter contains the organizationId with 'business_' prefix
    const organizationId = state as string;

    // Exchange code for tokens and store them
    console.log('Exchanging code for tokens...');
    await GoogleBusinessService.handleOAuthCallback(code as string, organizationId);
    console.log('OAuth tokens successfully stored');

    // Redirect back to the dashboard with success
    res.redirect(`${runtimeEnv.appUrl}/biztag?oauth=success&tab=reviews`);
  } catch (error) {
    console.error('Error handling OAuth callback:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error details:', errorMessage);
    res.redirect(`${runtimeEnv.appUrl}/biztag?error=oauth_failed&details=${encodeURIComponent(errorMessage)}`);
  }
});

/**
 * Check if Google Business Profile is connected
 * GET /api/google-business/status
 */
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Check if we have valid tokens
    const isConnected = await GoogleBusinessService.isConnected(organizationId);
    
    if (isConnected) {
      // Get accounts to show connection details
      const accounts = await GoogleBusinessService.getAccounts(organizationId);
      
      res.json({
        success: true,
        connected: true,
        accounts: accounts.length,
        accountNames: accounts.map(acc => acc.name)
      });
    } else {
      res.json({
        success: true,
        connected: false
      });
    }
  } catch (error) {
    console.error('Error checking connection status:', error);
    res.json({
      success: true,
      connected: false
    });
  }
});

/**
 * Search for businesses using Google Places API
 * POST /api/google-business/search
 */
router.post('/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { query } = req.body;
    
    if (!query || query.length < 3) {
      return res.status(400).json({ error: 'Query must be at least 3 characters long' });
    }

    // Use Google Places API for business search
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${runtimeEnv.googleMapsApiKey}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Google Places API error: ${response.statusText}`);
    }

    const data = await response.json() as any;
    
    // Transform the results to match our frontend expectations
    const results = data.results?.map((place: any) => ({
      place_id: place.place_id,
      name: place.name,
      formatted_address: place.formatted_address,
      rating: place.rating || 0,
      user_ratings_total: place.user_ratings_total || 0,
      photos: place.photos || [],
      formatted_phone_number: place.formatted_phone_number || '',
      website: place.website || '',
      business_status: place.business_status || 'OPERATIONAL'
    })) || [];

    res.json({
      success: true,
      results
    });
  } catch (error) {
    console.error('Error searching businesses:', error);
    res.status(500).json({ 
      error: 'Failed to search businesses',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Connect a business to user's account
 * POST /api/google-business/connect
 */
router.post('/connect', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { placeId, businessData } = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!placeId) {
      return res.status(400).json({ error: 'Place ID is required' });
    }

    // Use business data from the search result if available, otherwise create mock data
    let place = businessData;
    
    if (!place && runtimeEnv.googleMapsApiKey) {
      // Try to get place details from Google Places API if key is available
      try {
        const placeResponse = await fetch(
          `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=name,formatted_address,formatted_phone_number,website,photos,rating,user_ratings_total&key=${runtimeEnv.googleMapsApiKey}`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );

        if (placeResponse.ok) {
          const placeData = await placeResponse.json() as any;
          place = placeData.result;
        }
      } catch (apiError) {
        console.warn('Google Places API call failed, using fallback data:', apiError);
      }
    }

    // Fallback data if no place data available
    if (!place) {
      place = {
        name: 'Connected Business',
        formatted_address: 'Address not available',
        formatted_phone_number: '',
        website: '',
        photos: [],
        rating: 0,
        user_ratings_total: 0
      };
    }

    // Store the connected business in database
    const result = await pool.query(`
      INSERT INTO app.google_business_accounts (organization_id, place_id, business_name, business_address, business_phone, business_website, business_rating, total_reviews, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      ON CONFLICT (organization_id, place_id) 
      DO UPDATE SET 
        business_name = EXCLUDED.business_name,
        business_address = EXCLUDED.business_address,
        business_phone = EXCLUDED.business_phone,
        business_website = EXCLUDED.business_website,
        business_rating = EXCLUDED.business_rating,
        total_reviews = EXCLUDED.total_reviews,
        updated_at = NOW()
      RETURNING *
    `, [
      organizationId,
      placeId,
      place.name,
      place.formatted_address,
      place.formatted_phone_number || '',
      place.website || '',
      place.rating || 0,
      place.user_ratings_total || 0
    ]);

    res.json({
      success: true,
      business: {
        place_id: placeId,
        name: place.name,
        formatted_address: place.formatted_address,
        formatted_phone_number: place.formatted_phone_number,
        website: place.website,
        photos: place.photos || [],
        rating: place.rating || 0,
        user_ratings_total: place.user_ratings_total || 0
      }
    });
  } catch (error) {
    console.error('Error connecting business:', error);
    res.status(500).json({ 
      error: 'Failed to connect business',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get business reviews for a specific business
 * GET /api/google-business/reviews/:businessId
 */
router.get('/reviews/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // For now, return mock reviews since we don't have Google Business Profile API access
    // In a real implementation, you would fetch reviews from Google Business Profile API
    const mockReviews = [
      {
        id: 'review_1',
        author_name: 'Rajesh Kumar',
        rating: 5,
        text: 'Excellent quality products! The organic vegetables are always fresh and the service is outstanding. Highly recommended for anyone looking for genuine agro products.',
        time: '2 days ago',
        response: null
      },
      {
        id: 'review_2',
        author_name: 'Priya Patel',
        rating: 4,
        text: 'Good variety of products. Prices are reasonable and staff is helpful. The only improvement needed is better packaging.',
        time: '1 week ago',
        response: 'Thank you for your valuable feedback! We are working on improving our packaging. We appreciate your support!'
      },
      {
        id: 'review_3',
        author_name: 'Amit Shah',
        rating: 5,
        text: 'Best place for organic food in Vadodara! Fresh produce, great quality, and reasonable prices. The team is very knowledgeable about their products.',
        time: '2 weeks ago',
        response: null
      },
      {
        id: 'review_4',
        author_name: 'Sneha Desai',
        rating: 3,
        text: 'Products are good but sometimes they run out of stock. Need better inventory management.',
        time: '3 weeks ago',
        response: null
      },
      {
        id: 'review_5',
        author_name: 'Kiran Mehta',
        rating: 5,
        text: 'Amazing experience! The quality of their grains and pulses is unmatched. I have been a regular customer for over a year now.',
        time: '1 month ago',
        response: 'Thank you so much for being a loyal customer! We truly appreciate your continued support and trust in our products.'
      },
      {
        id: 'review_6',
        author_name: 'Vikram Joshi',
        rating: 4,
        text: 'Reliable supplier of organic products. Their customer service is prompt and they always deliver on time.',
        time: '1 month ago',
        response: null
      },
      {
        id: 'review_7',
        author_name: 'Anjali Sharma',
        rating: 5,
        text: 'Love their range of organic spices and grains! Everything is pure and authentic. Will definitely recommend to friends and family.',
        time: '2 months ago',
        response: null
      }
    ];

    res.json({
      success: true,
      reviews: mockReviews
    });
  } catch (error) {
    console.error('Error fetching business reviews:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business reviews',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Generate AI response for a review
 * POST /api/google-business/ai/generate-response
 */
router.post('/ai/generate-response', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { reviewText, rating } = req.body;
    
    if (!reviewText) {
      return res.status(400).json({ error: 'Review text is required' });
    }

    // Use OpenRouter API for AI response generation
    const openRouterApiKey = runtimeEnv.openRouterApiKey;
    
    const prompt = `You are a helpful assistant for a business. A customer left a ${rating}-star review: "${reviewText}". Please generate a professional response, keeping it concise (max 200 words). Make it sound natural and appreciative.`;

    const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openRouterApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        "model": "google/gemma-3n-e4b-it:free",
        "messages": [
          { "role": "user", "content": prompt }
        ]
      })
    });

    if (!aiResponse.ok) {
      const errorBody = await aiResponse.json() as any;
      console.error('OpenRouter API Error:', errorBody);
      throw new Error(`Failed to generate AI response: ${errorBody.message || aiResponse.statusText}`);
    }

    const data = await aiResponse.json() as any;
    const response = data.choices[0]?.message?.content;

    if (!response) {
      throw new Error('AI response was empty or malformed.');
    }

    res.json({
      success: true,
      response: response.trim()
    });
  } catch (error) {
    console.error('Error generating AI response:', error);
    res.status(500).json({ 
      error: 'Failed to generate AI response',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Respond to a review with AI assistance
 * POST /api/google-business/reviews/:businessId/:reviewId/reply
 */
router.post('/reviews/:businessId/:reviewId/reply', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId, reviewId } = req.params;
    const { responseText, useAI = false, tone = 'professional' } = req.body;
    
    console.log(`🔄 Review reply request for business ${businessId}, review ${reviewId}`);
    console.log('📝 Request data:', { responseText: responseText?.substring(0, 100) + '...', useAI, tone });
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!responseText || responseText.trim().length === 0) {
      return res.status(400).json({ error: 'Response text is required' });
    }

    // If AI is requested, enhance the response
    let finalResponseText = responseText;
    if (useAI) {
      try {
        console.log('🤖 AI enhancement requested');
        
        // Get the review details to provide context to AI
        const reviews = await GoogleBusinessService.fetchGoogleReviews(organizationId, businessId, { limit: 100 });
        const targetReview = reviews.find(r => r.id === reviewId);
        
        if (targetReview) {
          const businessProfile = await GoogleBusinessService.getBusinessProfile(organizationId, businessId);
          const businessName = businessProfile?.title || 'our business';
          
          finalResponseText = await AIService.generateReviewResponse(
            targetReview.text || '',
            targetReview.rating || 5,
            businessName,
            {
              tone: tone,
              maxLength: 200,
              includeBusinessName: true
            }
          );
          
          console.log('✅ AI response generated:', finalResponseText.substring(0, 100) + '...');
        } else {
          console.warn('⚠️ Review not found for AI enhancement, using original text');
        }
      } catch (aiError) {
        console.warn('⚠️ AI enhancement failed, using original text:', aiError);
        finalResponseText = responseText;
      }
    }

    const success = await GoogleBusinessService.respondToReviewSimple(organizationId, businessId, reviewId, finalResponseText);
    
    if (success) {
      console.log('✅ Review response posted successfully');
    res.json({
        success: true,
        message: 'Review response posted successfully',
        responseText: finalResponseText,
        timestamp: new Date().toISOString()
      });
    } else {
      console.log('❌ Failed to post review response');
      res.status(500).json({
        success: false,
        error: 'Failed to post review response',
        message: 'Unable to post response to Google Business Profile'
      });
    }
  } catch (error) {
    console.error('❌ Error responding to review:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to respond to review',
      message: error instanceof Error ? error.message : 'Unknown error occurred',
      details: error instanceof Error ? error.stack : String(error)
    });
  }
});

/**
 * Get business insights
 * GET /api/google-business/insights/:businessId
 */
router.get('/insights/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    const { period = 'week' } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const insights = await GoogleBusinessService.getBusinessInsights(organizationId, businessId, period as string);
    
    res.json({
      success: true,
      insights
    });
  } catch (error) {
    console.error('Error fetching business insights:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business insights',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get review analytics
 * GET /api/google-business/analytics/:businessId/reviews
 */
router.get('/analytics/:businessId/reviews', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    const { period = 'month' } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const analytics = await GoogleBusinessService.getReviewAnalytics(organizationId, businessId, period as string);
    
    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    console.error('Error fetching review analytics:', error);
    res.status(500).json({ 
      error: 'Failed to fetch review analytics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Perform sentiment analysis on reviews
 * POST /api/google-business/sentiment-analysis
 */
router.post('/sentiment-analysis', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { reviews } = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!reviews || !Array.isArray(reviews)) {
      return res.status(400).json({ error: 'Reviews array is required' });
    }

    const analysis = await GoogleBusinessService.analyzeReviewSentiment(organizationId, reviews);
    
    res.json({
      success: true,
      analysis
    });
  } catch (error) {
    console.error('Error analyzing review sentiment:', error);
    res.status(500).json({ 
      error: 'Failed to analyze review sentiment',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Bulk respond to reviews
 * POST /api/google-business/reviews/:businessId/bulk-respond
 */
router.post('/reviews/:businessId/bulk-respond', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    const { responses } = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!responses || !Array.isArray(responses)) {
      return res.status(400).json({ error: 'Responses array is required' });
    }

    const results = await GoogleBusinessService.bulkRespondToReviews(organizationId, businessId, responses);
    
    res.json({
      success: true,
      results
    });
  } catch (error) {
    console.error('Error bulk responding to reviews:', error);
    res.status(500).json({ 
      error: 'Failed to bulk respond to reviews',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Export reviews data
 * GET /api/google-business/reviews/:businessId/export
 */
router.get('/reviews/:businessId/export', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { businessId } = req.params;
    const { format = 'csv', startDate, endDate } = req.query;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const downloadUrl = await GoogleBusinessService.exportReviews(organizationId, businessId, {
      format: format as string,
      startDate: startDate as string,
      endDate: endDate as string
    });
    
    res.json({
      success: true,
      downloadUrl
    });
  } catch (error) {
    console.error('Error exporting reviews:', error);
    res.status(500).json({ 
      error: 'Failed to export reviews',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get review templates
 * GET /api/google-business/templates
 */
router.get('/templates', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const templates = await GoogleBusinessService.getReviewTemplates(organizationId);
    
    res.json({
      success: true,
      templates
    });
  } catch (error) {
    console.error('Error fetching review templates:', error);
    res.status(500).json({ 
      error: 'Failed to fetch review templates',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Create review template
 * POST /api/google-business/templates
 */
router.post('/templates', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const template = req.body;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const createdTemplate = await GoogleBusinessService.createReviewTemplate(organizationId, template);
    
    res.json({
      success: true,
      template: createdTemplate
    });
  } catch (error) {
    console.error('Error creating review template:', error);
    res.status(500).json({ 
      error: 'Failed to create review template',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;
