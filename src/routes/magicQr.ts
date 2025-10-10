/**
 * Magic QR API Routes
 * Handles smart QR codes for customer acquisition and tracking
 */

import { Router } from 'express';
import { MagicQrService } from '../services/magicQrService';

const router = Router();

// Middleware to extract organization ID from JWT token
const getOrganizationId = (req: any) => {
  return req.user?.organizationId || req.user?.organization_id;
};

/**
 * @route GET /api/magicqr/codes
 * @desc Get all QR codes for organization
 * @access Private
 */
router.get('/codes', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      status: req.query.status,
      objective: req.query.objective,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };

    const qrCodes = await MagicQrService.getQRCodes(organizationId, filters);
    res.json({ success: true, data: qrCodes });
  } catch (error) {
    console.error('Error fetching QR codes:', error);
    res.status(500).json({ error: 'Failed to fetch QR codes' });
  }
});

/**
 * @route POST /api/magicqr/codes
 * @desc Create a new QR code
 * @access Private
 */
router.post('/codes', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const qrCodeData = {
      ...req.body,
      organizationId,
      createdBy: req.user?.id
    };

    const qrCode = await MagicQrService.createQRCode(qrCodeData);
    res.status(201).json({ success: true, data: qrCode });
  } catch (error) {
    console.error('Error creating QR code:', error);
    res.status(500).json({ error: 'Failed to create QR code' });
  }
});

/**
 * @route GET /api/magicqr/codes/:identifier
 * @desc Get a specific QR code by ID or slug
 * @access Private
 */
router.get('/codes/:identifier', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const qrCode = await MagicQrService.getQRCode(req.params.identifier, organizationId);
    if (!qrCode) {
      return res.status(404).json({ error: 'QR code not found' });
    }

    res.json({ success: true, data: qrCode });
  } catch (error) {
    console.error('Error fetching QR code:', error);
    res.status(500).json({ error: 'Failed to fetch QR code' });
  }
});

/**
 * @route PUT /api/magicqr/codes/:qrCodeId
 * @desc Update a QR code
 * @access Private
 */
router.put('/codes/:qrCodeId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const qrCode = await MagicQrService.updateQRCode(
      req.params.qrCodeId,
      organizationId,
      req.body
    );

    if (!qrCode) {
      return res.status(404).json({ error: 'QR code not found' });
    }

    res.json({ success: true, data: qrCode });
  } catch (error) {
    console.error('Error updating QR code:', error);
    res.status(500).json({ error: 'Failed to update QR code' });
  }
});

/**
 * @route POST /api/magicqr/codes/:qrCodeId/activate
 * @desc Activate a QR code
 * @access Private
 */
router.post('/codes/:qrCodeId/activate', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const qrCode = await MagicQrService.activateQRCode(req.params.qrCodeId, organizationId);
    if (!qrCode) {
      return res.status(404).json({ error: 'QR code not found' });
    }

    res.json({ success: true, data: qrCode });
  } catch (error) {
    console.error('Error activating QR code:', error);
    res.status(500).json({ error: 'Failed to activate QR code' });
  }
});

/**
 * @route DELETE /api/magicqr/codes/:qrCodeId
 * @desc Delete a QR code
 * @access Private
 */
router.delete('/codes/:qrCodeId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    await MagicQrService.deleteQRCode(req.params.qrCodeId, organizationId);
    res.json({ success: true, message: 'QR code deleted successfully' });
  } catch (error) {
    console.error('Error deleting QR code:', error);
    res.status(500).json({ error: 'Failed to delete QR code' });
  }
});

/**
 * @route POST /api/magicqr/scans
 * @desc Record a QR scan
 * @access Public (for QR code scanning)
 */
router.post('/scans', async (req: any, res: any) => {
  try {
    const scanData = {
      ...req.body,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent'),
      sessionId: req.body.sessionId || require('crypto').randomUUID()
    };

    const scan = await MagicQrService.recordScan(scanData);
    res.status(201).json({ success: true, data: scan });
  } catch (error) {
    console.error('Error recording scan:', error);
    res.status(500).json({ error: 'Failed to record scan' });
  }
});

/**
 * @route POST /api/magicqr/scans/:scanId/convert
 * @desc Mark a scan as converted
 * @access Private
 */
router.post('/scans/:scanId/convert', async (req: any, res: any) => {
  try {
    const { customerId, conversionValue } = req.body;
    if (!customerId) {
      return res.status(400).json({ error: 'Customer ID is required' });
    }

    const scan = await MagicQrService.markScanConverted(
      req.params.scanId,
      customerId,
      conversionValue
    );

    res.json({ success: true, data: scan });
  } catch (error) {
    console.error('Error marking scan as converted:', error);
    res.status(500).json({ error: 'Failed to mark scan as converted' });
  }
});

/**
 * @route GET /api/magicqr/codes/:qrCodeId/scans
 * @desc Get scans for a QR code
 * @access Private
 */
router.get('/codes/:qrCodeId/scans', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      converted: req.query.converted === 'true' ? true : req.query.converted === 'false' ? false : undefined,
      dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom) : undefined,
      dateTo: req.query.dateTo ? new Date(req.query.dateTo) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };

    const scans = await MagicQrService.getScans(req.params.qrCodeId, organizationId, filters);
    res.json({ success: true, data: scans });
  } catch (error) {
    console.error('Error fetching scans:', error);
    res.status(500).json({ error: 'Failed to fetch scans' });
  }
});

/**
 * @route GET /api/magicqr/analytics
 * @desc Get QR analytics
 * @access Private
 */
router.get('/analytics', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom) : undefined,
      dateTo: req.query.dateTo ? new Date(req.query.dateTo) : undefined
    };

    const analytics = await MagicQrService.getAnalytics(organizationId, filters);
    res.json({ success: true, data: analytics });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

/**
 * @route GET /api/magicqr/codes/:qrCodeId/analytics
 * @desc Get analytics for a specific QR code
 * @access Private
 */
router.get('/codes/:qrCodeId/analytics', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const period = req.query.period || 'day';
    const analytics = await MagicQrService.getQRCodeAnalytics(
      req.params.qrCodeId,
      organizationId,
      period as 'day' | 'week' | 'month'
    );

    res.json({ success: true, data: analytics });
  } catch (error) {
    console.error('Error fetching QR code analytics:', error);
    res.status(500).json({ error: 'Failed to fetch QR code analytics' });
  }
});

/**
 * @route GET /api/magicqr/top-performers
 * @desc Get top performing QR codes
 * @access Private
 */
router.get('/top-performers', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const limit = req.query.limit ? parseInt(req.query.limit) : 10;
    const topPerformers = await MagicQrService.getTopPerformers(organizationId, limit);

    res.json({ success: true, data: topPerformers });
  } catch (error) {
    console.error('Error fetching top performers:', error);
    res.status(500).json({ error: 'Failed to fetch top performers' });
  }
});

/**
 * @route GET /api/magicqr/codes/:qrCodeId/export
 * @desc Export QR code data
 * @access Private
 */
router.get('/codes/:qrCodeId/export', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const exportData = await MagicQrService.exportQRData(req.params.qrCodeId, organizationId);
    res.json({ success: true, data: exportData });
  } catch (error) {
    console.error('Error exporting QR data:', error);
    res.status(500).json({ error: 'Failed to export QR data' });
  }
});

/**
 * @route GET /api/magicqr/q/:slug
 * @desc Public QR code redirect endpoint
 * @access Public
 */
router.get('/q/:slug', async (req: any, res: any) => {
  try {
    const qrCode = await MagicQrService.getQRCodeBySlug(req.params.slug);
    if (!qrCode) {
      return res.status(404).json({ error: 'QR code not found' });
    }

    // Record the scan
    const scanData = {
      organizationId: qrCode.organization_id,
      qrCodeId: qrCode.id,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent'),
      sessionId: req.sessionID || require('crypto').randomUUID(),
      referrer: req.get('Referer'),
      utmSource: req.query.utm_source,
      utmMedium: req.query.utm_medium,
      utmCampaign: req.query.utm_campaign
    };

    await MagicQrService.recordScan(scanData);

    // Redirect to target URL
    const targetUrl = qrCode.target_url || qrCode.data;
    res.redirect(targetUrl);
  } catch (error) {
    console.error('Error processing QR redirect:', error);
    res.status(500).json({ error: 'Failed to process QR code' });
  }
});

export default router;
