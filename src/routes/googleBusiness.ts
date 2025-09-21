import { Router, Request, Response } from 'express';
import { GoogleBusinessService } from '../services/googleBusinessService';
import { authenticateToken } from '../middleware/auth';
import { runtimeEnv } from '../config/runtimeEnv';

const router = Router();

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

    const organizationId = state as string;
    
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

    const accounts = await GoogleBusinessService.getAccounts(organizationId);
    
    res.json({
      success: true,
      accounts
    });
  } catch (error) {
    console.error('Google Business accounts error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch Google Business accounts',
      details: error instanceof Error ? error.message : String(error)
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
 * Get reviews for a location
 * GET /api/google-business/reviews?accountId=xxx&locationId=xxx
 */
router.get('/reviews', authenticateToken, async (req: Request, res: Response) => {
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

export default router;
