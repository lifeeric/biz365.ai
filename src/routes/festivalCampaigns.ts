import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth';
import FestivalCampaignIntegrationService from '../services/festivalCampaignIntegrationService';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/festival-campaigns/upcoming
 * Get all upcoming festivals with their campaign templates
 */
router.get('/upcoming', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found'
      });
    }

    const festivals = await FestivalCampaignIntegrationService.getUpcomingFestivals(organizationId);
    
    res.json({
      success: true,
      data: festivals,
      message: 'Upcoming festivals retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching upcoming festivals:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch upcoming festivals'
    });
  }
});

/**
 * POST /api/festival-campaigns/create-from-festival
 * Create a campaign from a festival template
 */
router.post('/create-from-festival', [
  body('festivalId').isUUID().withMessage('Valid festival ID is required'),
  body('templateId').isUUID().withMessage('Valid template ID is required'),
  body('customizations').optional().isObject().withMessage('Customizations must be an object')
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

    const organizationId = req.user?.orgId;
    const userId = req.user?.userId;
    const { festivalId, templateId, customizations } = req.body;

    if (!organizationId || !userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const campaign = await FestivalCampaignIntegrationService.createCampaignFromFestival(
      organizationId,
      userId,
      festivalId,
      templateId,
      customizations
    );

    res.json({
      success: true,
      data: campaign,
      message: 'Campaign created from festival template successfully'
    });
  } catch (error) {
    console.error('Error creating campaign from festival:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create campaign from festival'
    });
  }
});

/**
 * POST /api/festival-campaigns/schedule
 * Schedule a campaign for future execution
 */
router.post('/schedule', [
  body('campaignId').isUUID().withMessage('Valid campaign ID is required'),
  body('scheduledTime').isISO8601().withMessage('Valid scheduled time is required'),
  body('channels').isArray().withMessage('Channels must be an array'),
  body('channels.*').isIn(['sms', 'email', 'whatsapp']).withMessage('Invalid channel type')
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

    const organizationId = req.user?.orgId;
    const userId = req.user?.userId;
    const { campaignId, scheduledTime, channels } = req.body;

    if (!organizationId || !userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Validate scheduled time is in the future
    const scheduledDate = new Date(scheduledTime);
    const now = new Date();
    
    if (scheduledDate <= now) {
      return res.status(400).json({
        success: false,
        error: 'Scheduled time must be in the future'
      });
    }

    const scheduledCampaign = await FestivalCampaignIntegrationService.scheduleCampaign(
      organizationId,
      userId,
      campaignId,
      scheduledTime,
      channels
    );

    res.json({
      success: true,
      data: scheduledCampaign,
      message: 'Campaign scheduled successfully'
    });
  } catch (error) {
    console.error('Error scheduling campaign:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to schedule campaign'
    });
  }
});

/**
 * GET /api/festival-campaigns/scheduled
 * Get all scheduled campaigns for the organization
 */
router.get('/scheduled', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found'
      });
    }

    const scheduledCampaigns = await FestivalCampaignIntegrationService.getScheduledCampaigns(organizationId);
    
    res.json({
      success: true,
      data: scheduledCampaigns,
      message: 'Scheduled campaigns retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching scheduled campaigns:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch scheduled campaigns'
    });
  }
});

/**
 * POST /api/festival-campaigns/cancel/:scheduledCampaignId
 * Cancel/Stop a scheduled campaign
 */
router.post('/cancel/:scheduledCampaignId', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const userId = req.user?.userId;
    const { scheduledCampaignId } = req.params;

    if (!organizationId || !userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const success = await FestivalCampaignIntegrationService.cancelScheduledCampaign(
      organizationId,
      userId,
      scheduledCampaignId
    );

    if (success) {
      res.json({
        success: true,
        message: 'Scheduled campaign cancelled successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        error: 'Failed to cancel scheduled campaign'
      });
    }
  } catch (error) {
    console.error('Error cancelling scheduled campaign:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to cancel scheduled campaign'
    });
  }
});

/**
 * POST /api/festival-campaigns/sync
 * Sync festival updates from admin panel
 */
router.post('/sync', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    
    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found'
      });
    }

    await FestivalCampaignIntegrationService.syncFestivalUpdates(organizationId);
    
    res.json({
      success: true,
      message: 'Festival updates synced successfully'
    });
  } catch (error) {
    console.error('Error syncing festival updates:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to sync festival updates'
    });
  }
});

/**
 * POST /api/festival-campaigns/execute-scheduled
 * Execute scheduled campaigns (internal endpoint for cron jobs)
 */
router.post('/execute-scheduled', async (req: Request, res: Response) => {
  try {
    // This endpoint should be protected and only accessible by internal services
    // For now, we'll add a simple check
    const authHeader = req.headers.authorization;
    if (authHeader !== `Bearer ${process.env.INTERNAL_API_KEY}`) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized access'
      });
    }

    await FestivalCampaignIntegrationService.executeScheduledCampaigns();
    
    res.json({
      success: true,
      message: 'Scheduled campaigns executed successfully'
    });
  } catch (error) {
    console.error('Error executing scheduled campaigns:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute scheduled campaigns'
    });
  }
});

export default router;
