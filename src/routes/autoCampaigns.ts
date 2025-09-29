import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import AutoCampaignService, { 
  CreateAutoCampaignData, 
  UpdateAutoCampaignData, 
  AutoCampaignFilters 
} from '../services/autoCampaignService';
import { AutoCampaignStatus, AutoCampaignTrigger, AutoCampaignCategory } from '../models/AutoCampaign';
import { authenticateToken } from '../middleware/auth';
import { requireOrganization } from '../middleware/organization';

const router = Router();

// Apply authentication and organization middleware to all routes
router.use(authenticateToken);
router.use(requireOrganization);

/**
 * @route GET /api/auto-campaigns
 * @desc Get auto campaigns with filters
 * @access Private
 */
router.get('/', [
  query('status').optional().isIn(Object.values(AutoCampaignStatus)),
  query('category').optional().isIn(Object.values(AutoCampaignCategory)),
  query('trigger').optional().isIn(Object.values(AutoCampaignTrigger)),
  query('isTemplate').optional().isBoolean(),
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
    const filters: AutoCampaignFilters = {
      organizationId,
      status: req.query.status as AutoCampaignStatus,
      category: req.query.category as AutoCampaignCategory,
      trigger: req.query.trigger as AutoCampaignTrigger,
      isTemplate: req.query.isTemplate === 'true',
      search: req.query.search as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
    };

    const { campaigns, total } = await AutoCampaignService.getAutoCampaigns(filters);

    res.json({
      success: true,
      data: {
        campaigns,
        total,
        filters,
      },
    });
  } catch (error) {
    console.error('Error fetching auto campaigns:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch auto campaigns',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route GET /api/auto-campaigns/templates
 * @desc Get auto campaign templates
 * @access Private
 */
router.get('/templates', [
  query('category').optional().isIn(Object.values(AutoCampaignCategory)),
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

    const category = req.query.category as AutoCampaignCategory;
    const templates = await AutoCampaignService.getAutoCampaignTemplates(category);

    res.json({
      success: true,
      data: {
        templates,
      },
    });
  } catch (error) {
    console.error('Error fetching auto campaign templates:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch auto campaign templates',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route GET /api/auto-campaigns/performance
 * @desc Get auto campaign performance summary
 * @access Private
 */
router.get('/performance', async (req: Request, res: Response) => {
  try {
    const organizationId = req.organizationId!;
    const performance = await AutoCampaignService.getAutoCampaignPerformance(organizationId);

    res.json({
      success: true,
      data: performance,
    });
  } catch (error) {
    console.error('Error fetching auto campaign performance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch auto campaign performance',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route GET /api/auto-campaigns/:id
 * @desc Get auto campaign by ID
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
    const campaign = await AutoCampaignService.getAutoCampaignById(id, organizationId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Auto campaign not found',
      });
    }

    res.json({
      success: true,
      data: campaign,
    });
  } catch (error) {
    console.error('Error fetching auto campaign:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns
 * @desc Create a new auto campaign
 * @access Private
 */
router.post('/', [
  body('name').isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('category').isIn(Object.values(AutoCampaignCategory)),
  body('templateId').isString(),
  body('templateName').isString(),
  body('trigger').isIn(Object.values(AutoCampaignTrigger)),
  body('conditions').isObject(),
  body('audience').isObject(),
  body('messageContent').isObject(),
  body('schedule').isObject(),
  body('channels').isArray().isLength({ min: 1 }),
  body('channels.*').isIn(['sms', 'email', 'whatsapp']),
  body('status').optional().isIn(Object.values(AutoCampaignStatus)),
  body('isTemplate').optional().isBoolean(),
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
    const campaignData: CreateAutoCampaignData = {
      organizationId,
      ...req.body,
    };

    const campaign = await AutoCampaignService.createAutoCampaign(campaignData);

    res.status(201).json({
      success: true,
      data: campaign,
      message: 'Auto campaign created successfully',
    });
  } catch (error) {
    console.error('Error creating auto campaign:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns/templates/:templateId
 * @desc Create auto campaign from template
 * @access Private
 */
router.post('/templates/:templateId', [
  param('templateId').isUUID(),
  body('name').optional().isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('conditions').optional().isObject(),
  body('audience').optional().isObject(),
  body('messageContent').optional().isObject(),
  body('schedule').optional().isObject(),
  body('channels').optional().isArray(),
  body('channels.*').optional().isIn(['sms', 'email', 'whatsapp']),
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

    const campaign = await AutoCampaignService.createFromTemplate(templateId, organizationId, customizations);

    res.status(201).json({
      success: true,
      data: campaign,
      message: 'Auto campaign created from template successfully',
    });
  } catch (error) {
    console.error('Error creating auto campaign from template:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create auto campaign from template',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route PUT /api/auto-campaigns/:id
 * @desc Update auto campaign
 * @access Private
 */
router.put('/:id', [
  param('id').isUUID(),
  body('name').optional().isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('conditions').optional().isObject(),
  body('audience').optional().isObject(),
  body('messageContent').optional().isObject(),
  body('schedule').optional().isObject(),
  body('channels').optional().isArray(),
  body('channels.*').optional().isIn(['sms', 'email', 'whatsapp']),
  body('status').optional().isIn(Object.values(AutoCampaignStatus)),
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
    const updateData: UpdateAutoCampaignData = req.body;

    const campaign = await AutoCampaignService.updateAutoCampaign(id, organizationId, updateData);

    res.json({
      success: true,
      data: campaign,
      message: 'Auto campaign updated successfully',
    });
  } catch (error) {
    console.error('Error updating auto campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to update auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route DELETE /api/auto-campaigns/:id
 * @desc Delete auto campaign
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

    await AutoCampaignService.deleteAutoCampaign(id, organizationId);

    res.json({
      success: true,
      message: 'Auto campaign deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting auto campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to delete auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns/:id/activate
 * @desc Activate auto campaign
 * @access Private
 */
router.post('/:id/activate', [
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

    const campaign = await AutoCampaignService.activateAutoCampaign(id, organizationId);

    res.json({
      success: true,
      data: campaign,
      message: 'Auto campaign activated successfully',
    });
  } catch (error) {
    console.error('Error activating auto campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to activate auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns/:id/deactivate
 * @desc Deactivate auto campaign
 * @access Private
 */
router.post('/:id/deactivate', [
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

    const campaign = await AutoCampaignService.deactivateAutoCampaign(id, organizationId);

    res.json({
      success: true,
      data: campaign,
      message: 'Auto campaign deactivated successfully',
    });
  } catch (error) {
    console.error('Error deactivating auto campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to deactivate auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns/:id/performance
 * @desc Update auto campaign performance metrics
 * @access Private
 */
router.post('/:id/performance', [
  param('id').isUUID(),
  body('sent').optional().isInt({ min: 0 }),
  body('delivered').optional().isInt({ min: 0 }),
  body('opened').optional().isInt({ min: 0 }),
  body('clicked').optional().isInt({ min: 0 }),
  body('converted').optional().isInt({ min: 0 }),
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
    const metrics = req.body;

    const campaign = await AutoCampaignService.updatePerformanceMetrics(id, organizationId, metrics);

    res.json({
      success: true,
      data: campaign,
      message: 'Auto campaign performance updated successfully',
    });
  } catch (error) {
    console.error('Error updating auto campaign performance:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to update auto campaign performance',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns/:id/execute
 * @desc Execute auto campaign for specific customer
 * @access Private
 */
router.post('/:id/execute', [
  param('id').isUUID(),
  body('customerData').isObject(),
  body('customerData.name').optional().isString(),
  body('customerData.email').optional().isEmail(),
  body('customerData.phone').optional().isString(),
  body('customerData.businessName').optional().isString(),
  body('customerData.discountAmount').optional().isString(),
  body('customerData.expiryDate').optional().isString(),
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
    const { customerData } = req.body;

    const result = await AutoCampaignService.executeAutoCampaign(id, organizationId, customerData);

    res.json({
      success: true,
      data: result,
      message: `Auto campaign executed. ${result.sent} messages sent, ${result.failed} failed.`,
    });
  } catch (error) {
    console.error('Error executing auto campaign:', error);
    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Failed to execute auto campaign',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * @route POST /api/auto-campaigns/templates/:templateId/preview
 * @desc Preview auto campaign template
 * @access Private
 */
router.post('/templates/:templateId/preview', [
  param('templateId').isUUID(),
  body('customizations').optional().isObject(),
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
    const { customizations } = req.body;

    // This would typically generate a preview of the campaign
    // For now, return a success response
    res.json({
      success: true,
      data: {
        templateId,
        customizations,
        preview: 'Campaign preview generated successfully',
      },
      message: 'Campaign preview generated successfully',
    });
  } catch (error) {
    console.error('Error previewing auto campaign template:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to preview auto campaign template',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
