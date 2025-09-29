import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import CampaignService, { CreateCampaignData, UpdateCampaignData, CampaignFilters } from '../services/campaignService';
import { CampaignStatus, RewardType, RedemptionType } from '../models/Campaign';
import { authenticateToken } from '../middleware/auth';
import { requireOrganization } from '../middleware/organization';

const router = Router();

// Apply authentication and organization middleware to all routes
router.use(authenticateToken);
router.use(requireOrganization);

/**
 * @route GET /api/campaigns
 * @desc Get campaigns with filters
 * @access Private
 */
router.get('/', [
  query('status').optional().isIn(Object.values(CampaignStatus)),
  query('isTemplate').optional().isBoolean(),
  query('templateCategory').optional().isString(),
  query('rewardType').optional().isIn(Object.values(RewardType)),
  query('search').optional().isString(),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const organizationId = req.organizationId!;
    const filters: CampaignFilters = {
      organizationId,
      status: req.query.status as CampaignStatus,
      isTemplate: req.query.isTemplate === 'true',
      templateCategory: req.query.templateCategory as string,
      rewardType: req.query.rewardType as RewardType,
      search: req.query.search as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
    };

    const { campaigns, total } = await CampaignService.getCampaigns(filters);

    res.json({
      success: true,
      data: {
        campaigns,
        total,
        filters,
      },
    });
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch campaigns',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route GET /api/campaigns/templates
 * @desc Get campaign templates
 * @access Private
 */
router.get('/templates', [
  query('category').optional().isString(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const category = req.query.category as string;
    const templates = await CampaignService.getCampaignTemplates(category);

    res.json({
      success: true,
      data: {
        templates,
      },
    });
  } catch (error) {
    console.error('Error fetching campaign templates:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch campaign templates',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route GET /api/campaigns/performance
 * @desc Get campaign performance summary
 * @access Private
 */
router.get('/performance', async (req: Request, res: Response) => {
  try {
    const organizationId = req.organizationId!;
    const performance = await CampaignService.getCampaignPerformance(organizationId);

    res.json({
      success: true,
      data: performance,
    });
  } catch (error) {
    console.error('Error fetching campaign performance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch campaign performance',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route GET /api/campaigns/:id
 * @desc Get campaign by ID
 * @access Private
 */
router.get('/:id', [
  param('id').isUUID(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;
    const organizationId = req.organizationId!;
    const campaign = await CampaignService.getCampaignById(id, organizationId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found',
      });
    }

    res.json({
      success: true,
      data: campaign,
    });
  } catch (error) {
    console.error('Error fetching campaign:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/campaigns
 * @desc Create a new campaign
 * @access Private
 */
router.post('/', [
  body('name').isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('channels').isObject(),
  body('channels.whatsapp').isBoolean(),
  body('channels.sms').isBoolean(),
  body('channels.email').isBoolean(),
  body('reward').isObject(),
  body('reward.type').isIn(Object.values(RewardType)),
  body('reward.value_percent').optional().isFloat({ min: 1, max: 100 }),
  body('reward.value_amount').optional().isFloat({ min: 0 }),
  body('reward.item_label').optional().isString(),
  body('reward.applies_to').optional().isIn(['ENTIRE_PURCHASE', 'SPECIFIC_PURCHASE']),
  body('reward.max_redeem_amount').optional().isFloat({ min: 0 }),
  body('reward.min_purchase_amount').optional().isFloat({ min: 0 }),
  body('reward.currency').optional().isString(),
  body('titles').isObject(),
  body('titles.headline').isString().isLength({ min: 1, max: 255 }),
  body('titles.subheadline').isString().isLength({ max: 255 }),
  body('terms').isObject(),
  body('terms.expiry_date').matches(/^\d{2}\/\d{2}\/\d{4}$/),
  body('terms.redemption_per_customer').isIn(Object.values(RedemptionType)),
  body('terms.clauses').isArray(),
  body('terms.custom_text').optional().isString(),
  body('terms.contact_number').optional().isString(),
  body('creative').isObject(),
  body('creative.theme_color').matches(/^#[0-9A-Fa-f]{6}$/),
  body('creative.text_color').matches(/^#[0-9A-Fa-f]{6}$/),
  body('creative.logo_url').optional().isURL(),
  body('creative.banner').isObject(),
  body('creative.banner.source').isIn(['upload', 'unsplash']),
  body('creative.banner.query').optional().isString(),
  body('creative.banner.selected_url').isString(),
  body('messaging').isObject(),
  body('messaging.sms').optional().isObject(),
  body('messaging.sms.copy').optional().isString().isLength({ max: 1600 }),
  body('messaging.sms.link').optional().isObject(),
  body('messaging.sms.link.mode').optional().isIn(['reelo', 'custom']),
  body('messaging.sms.link.url').optional().isString(),
  body('messaging.email').optional().isObject(),
  body('messaging.email.subject').optional().isString().isLength({ max: 255 }),
  body('messaging.email.preheader').optional().isString().isLength({ max: 255 }),
  body('messaging.whatsapp').optional().isObject(),
  body('messaging.whatsapp.copy').optional().isString().isLength({ max: 1600 }),
  body('messaging.whatsapp.link').optional().isObject(),
  body('messaging.whatsapp.link.mode').optional().isIn(['reelo', 'custom']),
  body('messaging.whatsapp.link.url').optional().isString(),
  body('scheduledAt').optional().isISO8601(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const organizationId = req.organizationId!;
    const campaignData: CreateCampaignData = {
      organizationId,
      ...req.body,
    };

    const campaign = await CampaignService.createCampaign(campaignData);

    res.status(201).json({
      success: true,
      data: campaign,
      message: 'Campaign created successfully',
    });
  } catch (error) {
    console.error('Error creating campaign:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/campaigns/templates/:templateId
 * @desc Create campaign from template
 * @access Private
 */
router.post('/templates/:templateId', [
  param('templateId').isUUID(),
  body('name').optional().isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('channels').optional().isObject(),
  body('titles').optional().isObject(),
  body('terms').optional().isObject(),
  body('creative').optional().isObject(),
  body('messaging').optional().isObject(),
  body('scheduledAt').optional().isISO8601(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { templateId } = req.params;
    const organizationId = req.organizationId!;
    const customizations = req.body;

    const campaign = await CampaignService.createFromTemplate(templateId, organizationId, customizations);

    res.status(201).json({
      success: true,
      data: campaign,
      message: 'Campaign created from template successfully',
    });
  } catch (error) {
    console.error('Error creating campaign from template:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create campaign from template',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route PUT /api/campaigns/:id
 * @desc Update campaign
 * @access Private
 */
router.put('/:id', [
  param('id').isUUID(),
  body('name').optional().isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('channels').optional().isObject(),
  body('reward').optional().isObject(),
  body('titles').optional().isObject(),
  body('terms').optional().isObject(),
  body('creative').optional().isObject(),
  body('messaging').optional().isObject(),
  body('status').optional().isIn(Object.values(CampaignStatus)),
  body('scheduledAt').optional().isISO8601(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;
    const organizationId = req.organizationId!;
    const updateData: UpdateCampaignData = req.body;

    const campaign = await CampaignService.updateCampaign(id, organizationId, updateData);

    res.json({
      success: true,
      data: campaign,
      message: 'Campaign updated successfully',
    });
  } catch (error) {
    console.error('Error updating campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to update campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route DELETE /api/campaigns/:id
 * @desc Delete campaign
 * @access Private
 */
router.delete('/:id', [
  param('id').isUUID(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;
    const organizationId = req.organizationId!;

    await CampaignService.deleteCampaign(id, organizationId);

    res.json({
      success: true,
      message: 'Campaign deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to delete campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/campaigns/:id/performance
 * @desc Update campaign performance metrics
 * @access Private
 */
router.post('/:id/performance', [
  param('id').isUUID(),
  body('reach').optional().isInt({ min: 0 }),
  body('clicks').optional().isInt({ min: 0 }),
  body('conversions').optional().isInt({ min: 0 }),
  body('revenue').optional().isFloat({ min: 0 }),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;
    const organizationId = req.organizationId!;
    const performance = req.body;

    const campaign = await CampaignService.updateCampaignPerformance(id, organizationId, performance);

    res.json({
      success: true,
      data: campaign,
      message: 'Campaign performance updated successfully',
    });
  } catch (error) {
    console.error('Error updating campaign performance:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to update campaign performance',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/campaigns/:id/send
 * @desc Send campaign to recipients
 * @access Private
 */
router.post('/:id/send', [
  param('id').isUUID(),
  body('recipients').isObject(),
  body('recipients.sms').optional().isArray(),
  body('recipients.email').optional().isArray(),
  body('recipients.whatsapp').optional().isArray(),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;
    const organizationId = req.organizationId!;
    const { recipients } = req.body;

    const result = await CampaignService.sendCampaign(id, organizationId, recipients);

    res.json({
      success: true,
      data: result,
      message: `Campaign sent successfully. ${result.sent} messages sent, ${result.failed} failed.`,
    });
  } catch (error) {
    console.error('Error sending campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to send campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
