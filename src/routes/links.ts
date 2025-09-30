import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import campaignLinkService from '../services/campaignLinkService';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// POST /api/links/generate - Generate campaign link
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { campaignId, linkType, customUrl } = req.body;

    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: 'Campaign ID is required'
      });
    }

    const link = await campaignLinkService.generateCampaignLink({
      campaignId,
      linkType,
      customUrl
    });

    res.status(201).json({
      success: true,
      data: link,
      message: 'Campaign link generated successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/links/generate:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate campaign link'
    });
  }
});

// GET /api/links/:campaignId - Get campaign link
router.get('/:campaignId', async (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId;

    const link = await campaignLinkService.getCampaignLink(campaignId);

    if (!link) {
      return res.status(404).json({
        success: false,
        error: 'Campaign link not found'
      });
    }

    res.json({
      success: true,
      data: link
    });
  } catch (error) {
    console.error('Error in GET /api/links/:campaignId:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get campaign link'
    });
  }
});

// POST /api/links/:campaignId/qr - Generate QR code for campaign
router.post('/:campaignId/qr', async (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId;
    const { size, format, errorCorrectionLevel, margin, color } = req.body;

    const qrData = await campaignLinkService.generateCampaignQRCode(campaignId, {
      size,
      format,
      errorCorrectionLevel,
      margin,
      color
    });

    res.json({
      success: true,
      data: qrData,
      message: 'QR code generated successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/links/:campaignId/qr:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate QR code'
    });
  }
});

// GET /api/links/:campaignId/analytics - Get link analytics
router.get('/:campaignId/analytics', async (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId;

    const analytics = await campaignLinkService.getLinkAnalytics(campaignId);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error in GET /api/links/:campaignId/analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get link analytics'
    });
  }
});

// PUT /api/links/:campaignId - Update campaign link
router.put('/:campaignId', async (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId;

    const link = await campaignLinkService.updateCampaignLink(campaignId, req.body);

    if (!link) {
      return res.status(404).json({
        success: false,
        error: 'Campaign link not found'
      });
    }

    res.json({
      success: true,
      data: link,
      message: 'Campaign link updated successfully'
    });
  } catch (error) {
    console.error('Error in PUT /api/links/:campaignId:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update campaign link'
    });
  }
});

// DELETE /api/links/:campaignId - Delete campaign link
router.delete('/:campaignId', async (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId;

    const deleted = await campaignLinkService.deleteCampaignLink(campaignId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Campaign link not found'
      });
    }

    res.json({
      success: true,
      message: 'Campaign link deleted successfully'
    });
  } catch (error) {
    console.error('Error in DELETE /api/links/:campaignId:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete campaign link'
    });
  }
});

// POST /api/links/bulk-generate - Generate links for multiple campaigns
router.post('/bulk-generate', async (req: Request, res: Response) => {
  try {
    const { campaignIds } = req.body;

    if (!campaignIds || !Array.isArray(campaignIds) || campaignIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Campaign IDs array is required'
      });
    }

    const links = await campaignLinkService.generateBulkCampaignLinks(campaignIds);

    res.json({
      success: true,
      data: links,
      message: 'Campaign links generated successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/links/bulk-generate:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate bulk campaign links'
    });
  }
});

// GET /api/links/organization/:organizationId - Get organization campaign links
router.get('/organization/:organizationId', async (req: Request, res: Response) => {
  try {
    const organizationId = req.params.organizationId;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    // Verify user has access to this organization
    if (req.user?.orgId !== organizationId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this organization'
      });
    }

    const result = await campaignLinkService.getOrganizationCampaignLinks(organizationId, limit, offset);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Error in GET /api/links/organization/:organizationId:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization campaign links'
    });
  }
});

// GET /api/links/redirect/:linkCode - Redirect link (public endpoint)
router.get('/redirect/:linkCode', async (req: Request, res: Response) => {
  try {
    const linkCode = req.params.linkCode;
    const requestData = {
      userAgent: req.get('User-Agent'),
      ipAddress: req.ip,
      referrer: req.get('Referer')
    };

    const redirectData = await campaignLinkService.validateAndRedirect(linkCode, requestData);

    if (!redirectData) {
      return res.status(404).json({
        success: false,
        error: 'Link not found or inactive'
      });
    }

    // Redirect to campaign landing page
    res.redirect(redirectData.redirectUrl);
  } catch (error) {
    console.error('Error in GET /api/links/redirect/:linkCode:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process redirect'
    });
  }
});

// POST /api/links/click/:linkCode - Track link click (for manual tracking)
router.post('/click/:linkCode', async (req: Request, res: Response) => {
  try {
    const linkCode = req.params.linkCode;
    const clickData = {
      userAgent: req.get('User-Agent'),
      ipAddress: req.ip,
      referrer: req.get('Referer'),
      timestamp: new Date(),
      ...req.body
    };

    const link = await campaignLinkService.trackLinkClick(linkCode, clickData);

    if (!link) {
      return res.status(404).json({
        success: false,
        error: 'Link not found'
      });
    }

    res.json({
      success: true,
      data: link,
      message: 'Link click tracked successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/links/click/:linkCode:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to track link click'
    });
  }
});

export default router;
