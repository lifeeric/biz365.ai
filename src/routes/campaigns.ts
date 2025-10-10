import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import campaignService from '../services/campaignService';
import { validateCampaignCreation, validateCampaignUpdate } from '../validators/campaignValidator';
import { CampaignCreationAttributes, CampaignQueryParams } from '../models/Campaign';
import { AuthenticatedRequest } from '../types/auth';
import CampaignEmailService from '../services/campaignEmailService';
import CampaignSmsService from '../services/campaignSmsService';
import CampaignWhatsAppService from '../services/campaignWhatsAppService';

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

// =============================================
// CAMPAIGN EMAIL ENDPOINTS
// =============================================

/**
 * POST /api/campaigns/:id/send-email - Send campaign emails to customers
 */
router.post('/:id/send-email', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const {
      emailSubject,
      emailContent,
      recipientFilters,
      scheduleTime,
      sendImmediately = true
    } = req.body;

    if (!emailSubject || !emailContent) {
      return res.status(400).json({
        success: false,
        error: 'Email subject and content are required'
      });
    }

    // Prepare email data
    const emailData = {
      campaignId,
      organizationId,
      campaignName: campaign.campaignName || 'Campaign',
      campaignTitle: campaign.campaignTitle,
      emailSubject,
      emailContent,
      campaignLink: campaign.campaignLink,
      recipientFilters,
      scheduleTime: scheduleTime ? new Date(scheduleTime) : undefined,
      sendImmediately
    };

    // Send immediately or schedule
    let result;
    if (sendImmediately) {
      result = await CampaignEmailService.sendCampaignEmails(emailData);
    } else {
      result = await CampaignEmailService.scheduleCampaignEmail(emailData);
    }

    res.json({
      success: true,
      data: result,
      message: sendImmediately 
        ? `Campaign emails sent to ${result.sent} customers` 
        : 'Campaign email scheduled successfully'
    });

  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/send-email:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send campaign emails',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/campaigns/:id/send-test-email - Send test campaign email
 */
router.post('/:id/send-test-email', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const { testEmail, emailContent } = req.body;

    if (!testEmail || !emailContent) {
      return res.status(400).json({
        success: false,
        error: 'Test email address and content are required'
      });
    }

    const result = await CampaignEmailService.sendTestEmail(
      campaignId,
      organizationId,
      testEmail,
      emailContent,
      campaign.campaignLink
    );

    res.json({
      success: true,
      data: result,
      message: `Test email sent to ${testEmail}`
    });

  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/send-test-email:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send test email',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/campaigns/:id/email-stats - Get campaign email statistics
 */
router.get('/:id/email-stats', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    // Get email statistics from campaign analytics
    const { pool } = await import('../db/pg');
    const statsResult = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE event_type = 'email_sent') as sent_count,
        COUNT(*) FILTER (WHERE event_type = 'email_failed') as failed_count,
        COUNT(*) FILTER (WHERE event_type = 'email_opened') as opened_count,
        COUNT(*) FILTER (WHERE event_type = 'email_clicked') as clicked_count
      FROM app.campaign_analytics
      WHERE campaign_id = $1 AND organization_id = $2
    `, [campaignId, organizationId]);

    res.json({
      success: true,
      data: {
        campaignId,
        campaignName: campaign.campaignName,
        campaignLink: campaign.campaignLink,
        emailStats: statsResult.rows[0]
      }
    });

  } catch (error) {
    console.error('Error in GET /api/campaigns/:id/email-stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get email statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// =============================================
// CAMPAIGN SMS ENDPOINTS
// =============================================

/**
 * POST /api/campaigns/:id/send-sms - Send campaign SMS to customers
 */
router.post('/:id/send-sms', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const {
      smsContent,
      recipientFilters,
      scheduleTime,
      sendImmediately = true
    } = req.body;

    if (!smsContent) {
      return res.status(400).json({
        success: false,
        error: 'SMS content is required'
      });
    }

    // Prepare SMS data
    const smsData = {
      campaignId,
      organizationId,
      campaignName: campaign.campaignName || 'Campaign',
      smsContent,
      campaignLink: campaign.campaignLink,
      recipientFilters,
      scheduleTime: scheduleTime ? new Date(scheduleTime) : undefined,
      sendImmediately
    };

    // Send immediately or schedule
    let result;
    if (sendImmediately) {
      result = await CampaignSmsService.sendCampaignSms(smsData);
    } else {
      result = await CampaignSmsService.scheduleCampaignSms(smsData);
    }

    res.json({
      success: true,
      data: result,
      message: sendImmediately 
        ? `Campaign SMS sent to ${result.sent} customers` 
        : 'Campaign SMS scheduled successfully'
    });

  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/send-sms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send campaign SMS',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/campaigns/:id/send-test-sms - Send test campaign SMS
 */
router.post('/:id/send-test-sms', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const { testPhone, smsContent } = req.body;

    if (!testPhone || !smsContent) {
      return res.status(400).json({
        success: false,
        error: 'Test phone number and SMS content are required'
      });
    }

    const result = await CampaignSmsService.sendTestSms(
      campaignId,
      organizationId,
      testPhone,
      smsContent,
      campaign.campaignLink
    );

    res.json({
      success: true,
      data: result,
      message: `Test SMS sent to ${testPhone}`
    });

  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/send-test-sms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send test SMS',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// =============================================
// CAMPAIGN WHATSAPP ENDPOINTS
// =============================================

/**
 * POST /api/campaigns/:id/send-whatsapp - Send campaign WhatsApp messages to customers
 */
router.post('/:id/send-whatsapp', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const {
      whatsappContent,
      recipientFilters,
      scheduleTime,
      sendImmediately = true
    } = req.body;

    if (!whatsappContent) {
      return res.status(400).json({
        success: false,
        error: 'WhatsApp content is required'
      });
    }

    // Prepare WhatsApp data
    const whatsappData = {
      campaignId,
      organizationId,
      campaignName: campaign.campaignName || 'Campaign',
      whatsappContent,
      campaignLink: campaign.campaignLink,
      recipientFilters,
      scheduleTime: scheduleTime ? new Date(scheduleTime) : undefined,
      sendImmediately
    };

    // Send immediately or schedule
    let result;
    if (sendImmediately) {
      result = await CampaignWhatsAppService.sendCampaignWhatsApp(whatsappData);
    } else {
      result = await CampaignWhatsAppService.scheduleCampaignWhatsApp(whatsappData);
    }

    res.json({
      success: true,
      data: result,
      message: sendImmediately 
        ? `Campaign WhatsApp messages sent to ${result.sent} customers` 
        : 'Campaign WhatsApp messages scheduled successfully'
    });

  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/send-whatsapp:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send campaign WhatsApp messages',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/campaigns/:id/send-test-whatsapp - Send test campaign WhatsApp message
 */
router.post('/:id/send-test-whatsapp', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const campaignId = req.params.id;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    // Get campaign details to verify ownership
    const campaign = await campaignService.getCampaignById(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    const { testWhatsAppNumber, whatsappContent } = req.body;

    if (!testWhatsAppNumber || !whatsappContent) {
      return res.status(400).json({
        success: false,
        error: 'Test WhatsApp number and content are required'
      });
    }

    const result = await CampaignWhatsAppService.sendTestWhatsApp(
      campaignId,
      organizationId,
      testWhatsAppNumber,
      whatsappContent,
      campaign.campaignLink
    );

    res.json({
      success: true,
      data: result,
      message: `Test WhatsApp message sent to ${testWhatsAppNumber}`
    });

  } catch (error) {
    console.error('Error in POST /api/campaigns/:id/send-test-whatsapp:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send test WhatsApp message',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;