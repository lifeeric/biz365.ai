import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import campaignService from '../services/campaignService';
import { validateCampaignCreation, validateCampaignUpdate } from '../validators/campaignValidator';
import { CampaignCreationAttributes, CampaignQueryParams } from '../models/Campaign';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// GET /api/campaigns - Get campaigns with filtering
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const queryParams: CampaignQueryParams = {
      userId,
      organizationId,
      ...req.query
    };

    // Convert string parameters to appropriate types
    if (req.query.limit) queryParams.limit = parseInt(req.query.limit as string);
    if (req.query.offset) queryParams.offset = parseInt(req.query.offset as string);
    if (req.query.channels) {
      queryParams.channels = (req.query.channels as string).split(',') as any[];
    }

    const result = await campaignService.getCampaigns(queryParams);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Error in GET /api/campaigns:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get campaigns'
    });
  }
});

// GET /api/campaigns/drafts - Get draft campaigns
router.get('/drafts', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const drafts = await campaignService.getDrafts(userId, organizationId);

    res.json({
      success: true,
      data: drafts
    });
  } catch (error) {
    console.error('Error in GET /api/campaigns/drafts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get drafts'
    });
  }
});

// GET /api/campaigns/published - Get published campaigns
router.get('/published', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const publishedCampaigns = await campaignService.getPublishedCampaigns(userId, organizationId);

    res.json({
      success: true,
      data: publishedCampaigns
    });
  } catch (error) {
    console.error('Error in GET /api/campaigns/published:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get published campaigns'
    });
  }
});

// GET /api/campaigns/:id - Get campaign by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const campaignId = req.params.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.json({
      success: true,
      data: campaign
    });
  } catch (error) {
    console.error('Error in GET /api/campaigns/:id:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get campaign'
    });
  }
});

// POST /api/campaigns - Create new campaign
router.post('/', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Validate request body
    const validationResult = validateCampaignCreation(req.body);
    if (!validationResult.isValid) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: validationResult.errors
      });
    }

    const campaignData: CampaignCreationAttributes = {
      ...req.body,
      userId,
      organizationId
    };

    const campaign = await campaignService.createCampaign(campaignData);

    res.status(201).json({
      success: true,
      data: campaign,
      message: 'Campaign created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/campaigns:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create campaign'
    });
  }
});

// PUT /api/campaigns/:id - Update campaign
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const campaignId = req.params.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Validate request body
    const validationResult = validateCampaignUpdate(req.body);
    if (!validationResult.isValid) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: validationResult.errors
      });
    }

    const campaign = await campaignService.updateCampaign(campaignId, userId, req.body);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.json({
      success: true,
      data: campaign,
      message: 'Campaign updated successfully'
    });
  } catch (error) {
    console.error('Error in PUT /api/campaigns/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update campaign'
    });
  }
});

// POST /api/campaigns/:id/publish - Publish campaign
router.post('/:id/publish', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const campaignId = req.params.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const campaign = await campaignService.publishCampaign(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.json({
      success: true,
      data: campaign,
      message: 'Campaign published successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/publish:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to publish campaign'
    });
  }
});

// DELETE /api/campaigns/:id - Delete campaign
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const campaignId = req.params.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const deleted = await campaignService.deleteCampaign(campaignId, userId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.json({
      success: true,
      message: 'Campaign deleted successfully'
    });
  } catch (error) {
    console.error('Error in DELETE /api/campaigns/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete campaign'
    });
  }
});

// GET /api/campaigns/:id/performance - Get campaign performance
router.get('/:id/performance', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const campaignId = req.params.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.json({
      success: true,
      data: {
        performance: campaign.performance,
        campaignId: campaign.campaignId,
        campaignName: campaign.campaignName,
        status: campaign.status,
        publishedAt: campaign.publishedAt
      }
    });
  } catch (error) {
    console.error('Error in GET /api/campaigns/:id/performance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get campaign performance'
    });
  }
});

// GET /api/campaigns/:id/link - Get campaign link and QR code
router.get('/:id/link', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const campaignId = req.params.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const qrCodeUrl = campaign.campaignLink 
      ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(campaign.campaignLink)}`
      : null;

    res.json({
      success: true,
      data: {
        campaignLink: campaign.campaignLink,
        qrCodeUrl,
        campaignId: campaign.campaignId,
        campaignName: campaign.campaignName
      }
    });
  } catch (error) {
    console.error('Error in GET /api/campaigns/:id/link:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get campaign link'
    });
  }
});

export default router;