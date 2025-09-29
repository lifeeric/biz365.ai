/**
 * QR Code Routes
 * API endpoints for QR code management
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import qrCodeService from '../services/qrCodeService';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/qr-codes
 * Get all QR codes for the authenticated user's organization
 */
router.get('/', [
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as any).user.organization_id || (req as any).user.id;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const qrCodes = await qrCodeService.getQRCodesByOrganization(organizationId, limit, offset);

    res.json({
      success: true,
      data: qrCodes,
      pagination: {
        limit,
        offset,
        total: qrCodes.length
      }
    });
  } catch (error) {
    console.error('Error fetching QR codes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch QR codes'
    });
  }
});

/**
 * POST /api/qr-codes
 * Create a new QR code
 */
router.post('/', [
  body('name').notEmpty().withMessage('Name is required'),
  body('title').notEmpty().withMessage('Title is required'),
  body('reward_type').isIn(['discount', 'loyalty_points', 'cashback', 'free_item', 'custom']).withMessage('Invalid reward type'),
  body('reward_value').optional().isFloat({ min: 0 }).withMessage('Reward value must be positive'),
  body('redemption_limit').optional().isInt({ min: 1 }).withMessage('Redemption limit must be positive'),
  body('per_customer_limit').optional().isInt({ min: 1 }).withMessage('Per customer limit must be positive'),
  body('expiry_date').optional().isISO8601().withMessage('Invalid expiry date format')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as any).user.organization_id || (req as any).user.id;
    const createdBy = (req as any).user.id;

    const qrCodeData = {
      organization_id: organizationId,
      created_by: createdBy,
      ...req.body
    };

    const qrCode = await qrCodeService.createQRCode(qrCodeData);

    res.status(201).json({
      success: true,
      data: qrCode,
      message: 'QR code created successfully'
    });
  } catch (error) {
    console.error('Error creating QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create QR code'
    });
  }
});

/**
 * GET /api/qr-codes/:id
 * Get a specific QR code by ID
 */
router.get('/:id', [
  param('id').isUUID().withMessage('Invalid QR code ID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const organizationId = (req as any).user.organization_id || (req as any).user.id;

    const qrCode = await qrCodeService.getQRCodeById(id);

    if (!qrCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    // Check if user has access to this QR code
    if (qrCode.organization_id !== organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: qrCode
    });
  } catch (error) {
    console.error('Error fetching QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch QR code'
    });
  }
});

/**
 * PUT /api/qr-codes/:id
 * Update a QR code
 */
router.put('/:id', [
  param('id').isUUID().withMessage('Invalid QR code ID'),
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('title').optional().notEmpty().withMessage('Title cannot be empty'),
  body('reward_type').optional().isIn(['discount', 'loyalty_points', 'cashback', 'free_item', 'custom']).withMessage('Invalid reward type'),
  body('reward_value').optional().isFloat({ min: 0 }).withMessage('Reward value must be positive'),
  body('redemption_limit').optional().isInt({ min: 1 }).withMessage('Redemption limit must be positive'),
  body('per_customer_limit').optional().isInt({ min: 1 }).withMessage('Per customer limit must be positive'),
  body('expiry_date').optional().isISO8601().withMessage('Invalid expiry date format')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const organizationId = (req as any).user.organization_id || (req as any).user.id;

    // Check if QR code exists and user has access
    const existingQRCode = await qrCodeService.getQRCodeById(id);
    if (!existingQRCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    if (existingQRCode.organization_id !== organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const updatedQRCode = await qrCodeService.updateQRCode(id, req.body);

    res.json({
      success: true,
      data: updatedQRCode,
      message: 'QR code updated successfully'
    });
  } catch (error) {
    console.error('Error updating QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update QR code'
    });
  }
});

/**
 * DELETE /api/qr-codes/:id
 * Delete a QR code
 */
router.delete('/:id', [
  param('id').isUUID().withMessage('Invalid QR code ID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const organizationId = (req as any).user.organization_id || (req as any).user.id;

    // Check if QR code exists and user has access
    const existingQRCode = await qrCodeService.getQRCodeById(id);
    if (!existingQRCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    if (existingQRCode.organization_id !== organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const deleted = await qrCodeService.deleteQRCode(id);

    if (!deleted) {
      return res.status(500).json({
        success: false,
        message: 'Failed to delete QR code'
      });
    }

    res.json({
      success: true,
      message: 'QR code deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete QR code'
    });
  }
});

/**
 * POST /api/qr-codes/:id/activate
 * Activate a QR code
 */
router.post('/:id/activate', [
  param('id').isUUID().withMessage('Invalid QR code ID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const organizationId = (req as any).user.organization_id || (req as any).user.id;

    // Check if QR code exists and user has access
    const existingQRCode = await qrCodeService.getQRCodeById(id);
    if (!existingQRCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    if (existingQRCode.organization_id !== organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const updatedQRCode = await qrCodeService.updateQRCode(id, { status: 'active' as any });

    res.json({
      success: true,
      data: updatedQRCode,
      message: 'QR code activated successfully'
    });
  } catch (error) {
    console.error('Error activating QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to activate QR code'
    });
  }
});

/**
 * POST /api/qr-codes/:id/pause
 * Pause a QR code
 */
router.post('/:id/pause', [
  param('id').isUUID().withMessage('Invalid QR code ID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const organizationId = (req as any).user.organization_id || (req as any).user.id;

    // Check if QR code exists and user has access
    const existingQRCode = await qrCodeService.getQRCodeById(id);
    if (!existingQRCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    if (existingQRCode.organization_id !== organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const updatedQRCode = await qrCodeService.updateQRCode(id, { status: 'paused' as any });

    res.json({
      success: true,
      data: updatedQRCode,
      message: 'QR code paused successfully'
    });
  } catch (error) {
    console.error('Error pausing QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to pause QR code'
    });
  }
});

/**
 * GET /api/qr-codes/:id/analytics
 * Get analytics for a QR code
 */
router.get('/:id/analytics', [
  param('id').isUUID().withMessage('Invalid QR code ID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const organizationId = (req as any).user.organization_id || (req as any).user.id;

    // Check if QR code exists and user has access
    const existingQRCode = await qrCodeService.getQRCodeById(id);
    if (!existingQRCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    if (existingQRCode.organization_id !== organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const analytics = await qrCodeService.getQRCodeAnalytics(id);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error fetching QR code analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch QR code analytics'
    });
  }
});

/**
 * POST /api/qr-codes/scan
 * Record a QR code scan (public endpoint)
 */
router.post('/scan', [
  body('qr_code_url').notEmpty().withMessage('QR code URL is required'),
  body('scan_ip').optional().isIP().withMessage('Invalid IP address'),
  body('user_agent').optional().isString().withMessage('User agent must be a string'),
  body('referrer').optional().isString().withMessage('Referrer must be a string')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { qr_code_url, scan_ip, user_agent, referrer } = req.body;

    // Get QR code by URL
    const qrCode = await qrCodeService.getQRCodeByUrl(qr_code_url);
    if (!qrCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code not found'
      });
    }

    // Check if QR code is active
    if (qrCode.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'QR code is not active'
      });
    }

    // Record the scan
    const scanData = {
      organization_id: qrCode.organization_id,
      scan_ip,
      user_agent,
      referrer,
      device_info: {
        user_agent,
        timestamp: new Date().toISOString()
      }
    };

    const scan = await qrCodeService.recordScan(qrCode.id, scanData);

    res.json({
      success: true,
      data: {
        qr_code: qrCode,
        scan_id: scan.id
      },
      message: 'Scan recorded successfully'
    });
  } catch (error) {
    console.error('Error recording scan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record scan'
    });
  }
});

/**
 * POST /api/qr-codes/redemption
 * Process a redemption (public endpoint)
 */
router.post('/redemption', [
  body('scan_id').isUUID().withMessage('Invalid scan ID'),
  body('customer_email').optional().isEmail().withMessage('Invalid email address'),
  body('customer_phone').optional().isMobilePhone('any').withMessage('Invalid phone number'),
  body('customer_name').optional().isString().withMessage('Customer name must be a string'),
  body('reward_type').isIn(['discount', 'loyalty_points', 'cashback', 'free_item', 'custom']).withMessage('Invalid reward type'),
  body('reward_value').isFloat({ min: 0 }).withMessage('Reward value must be positive')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { scan_id, customer_email, customer_phone, customer_name, store_id, notes, reward_type, reward_value } = req.body;

    // Process the redemption
    const redemptionData = {
      qr_code_id: '', // Will be filled by the service
      organization_id: '', // Will be filled by the service
      customer_email,
      customer_phone,
      customer_name,
      store_id,
      notes,
      reward_type,
      reward_value
    };

    // TODO: Get QR code info from scan_id
    // For now, we'll need to implement this properly in the service
    
    res.status(501).json({
      success: false,
      message: 'Redemption processing not yet implemented'
    });
  } catch (error) {
    console.error('Error processing redemption:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process redemption'
    });
  }
});

export default router;
