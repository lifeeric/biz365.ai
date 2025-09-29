import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import qrCodeService from '../services/qrCodeService';
import { validateRequest } from '../middleware/validateRequest';
import { auth } from '../middleware/auth';
import { CustomError } from '../utils/customError';

const router = Router();

// Validation middleware
const createQRCodeValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('title').notEmpty().withMessage('Title is required'),
  body('reward_type').isIn(['discount', 'loyalty_points', 'cashback', 'free_item', 'custom']).withMessage('Invalid reward type'),
  body('reward_value').optional().isNumeric().withMessage('Reward value must be numeric'),
  body('expiry_date').optional().isISO8601().withMessage('Invalid expiry date format')
];

const updateQRCodeValidation = [
  param('id').isUUID().withMessage('Invalid QR code ID'),
  body('reward_type').optional().isIn(['discount', 'loyalty_points', 'cashback', 'free_item', 'custom']).withMessage('Invalid reward type'),
  body('reward_value').optional().isNumeric().withMessage('Reward value must be numeric'),
  body('expiry_date').optional().isISO8601().withMessage('Invalid expiry date format')
];

const scanValidation = [
  body('qr_code_url').notEmpty().withMessage('QR code URL is required'),
  body('customer_email').optional().isEmail().withMessage('Invalid email format'),
  body('customer_phone').optional().isMobilePhone().withMessage('Invalid phone format')
];

// Create QR Code
router.post('/', auth, createQRCodeValidation, validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    const userId = req.user?.id;

    if (!organizationId || !userId) {
      throw new CustomError('User organization not found', 400);
    }

    const qrCode = await qrCodeService.createQRCode(organizationId, userId, req.body);

    res.status(201).json({
      success: true,
      message: 'QR code created successfully',
      data: qrCode
    });
  } catch (error) {
    next(error);
  }
});

// Get QR Codes
router.get('/', auth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    const filters = {
      status: req.query.status as string,
      reward_type: req.query.reward_type as string,
      search: req.query.search as string
    };

    const qrCodes = await qrCodeService.getQRCodes(organizationId, filters);

    res.json({
      success: true,
      data: qrCodes
    });
  } catch (error) {
    next(error);
  }
});

// Get QR Code by ID
router.get('/:id', auth, [
  param('id').isUUID().withMessage('Invalid QR code ID')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    const qrCode = await qrCodeService.getQRCodeById(req.params.id, organizationId);

    res.json({
      success: true,
      data: qrCode
    });
  } catch (error) {
    next(error);
  }
});

// Update QR Code
router.put('/:id', auth, updateQRCodeValidation, validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    const qrCode = await qrCodeService.updateQRCode(req.params.id, organizationId, req.body);

    res.json({
      success: true,
      message: 'QR code updated successfully',
      data: qrCode
    });
  } catch (error) {
    next(error);
  }
});

// Delete QR Code
router.delete('/:id', auth, [
  param('id').isUUID().withMessage('Invalid QR code ID')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    await qrCodeService.deleteQRCode(req.params.id, organizationId);

    res.json({
      success: true,
      message: 'QR code deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

// Activate QR Code
router.post('/:id/activate', auth, [
  param('id').isUUID().withMessage('Invalid QR code ID')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    const qrCode = await qrCodeService.activateQRCode(req.params.id, organizationId);

    res.json({
      success: true,
      message: 'QR code activated successfully',
      data: qrCode
    });
  } catch (error) {
    next(error);
  }
});

// Pause QR Code
router.post('/:id/pause', auth, [
  param('id').isUUID().withMessage('Invalid QR code ID')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    const qrCode = await qrCodeService.pauseQRCode(req.params.id, organizationId);

    res.json({
      success: true,
      message: 'QR code paused successfully',
      data: qrCode
    });
  } catch (error) {
    next(error);
  }
});

// Get QR Code Analytics
router.get('/:id/analytics', auth, [
  param('id').isUUID().withMessage('Invalid QR code ID'),
  query('start_date').optional().isISO8601().withMessage('Invalid start date format'),
  query('end_date').optional().isISO8601().withMessage('Invalid end date format')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user?.organization_id;
    if (!organizationId) {
      throw new CustomError('User organization not found', 400);
    }

    const dateRange = req.query.start_date && req.query.end_date ? {
      start: new Date(req.query.start_date as string),
      end: new Date(req.query.end_date as string)
    } : undefined;

    const analytics = await qrCodeService.getQRAnalytics(req.params.id, organizationId, dateRange);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    next(error);
  }
});

// Record QR Code Scan (Public endpoint)
router.post('/scan', scanValidation, validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { qr_code_url, customer_email, customer_phone, customer_name } = req.body;
    
    // Get QR code by URL
    const qrCode = await qrCodeService.getQRCodeByUrl(qr_code_url);
    
    // Check if QR code is active and not expired
    if (!qrCode.isActive()) {
      throw new CustomError('QR code is not available', 400);
    }

    // Record scan
    const scanData = {
      qr_code_id: qrCode.id,
      customer_id: req.body.customer_id,
      scan_ip: req.ip,
      user_agent: req.get('User-Agent'),
      referrer: req.get('Referer'),
      device_info: req.body.device_info,
      location_data: req.body.location_data
    };

    const scan = await qrCodeService.recordScan(scanData);

    // Return QR code details for landing page
    res.json({
      success: true,
      data: {
        qr_code: qrCode,
        scan_id: scan.id
      }
    });
  } catch (error) {
    next(error);
  }
});

// Create Redemption
router.post('/redemption', [
  body('scan_id').isUUID().withMessage('Invalid scan ID'),
  body('customer_email').optional().isEmail().withMessage('Invalid email format'),
  body('customer_phone').optional().isMobilePhone().withMessage('Invalid phone format')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { scan_id, customer_email, customer_phone, customer_name, store_id, notes } = req.body;

    // Get scan to find QR code
    const scan = await qrCodeService.getScanById(scan_id);
    if (!scan) {
      throw new CustomError('Scan not found', 404);
    }

    const redemptionData = {
      scan_id,
      customer_email,
      customer_phone,
      customer_name,
      store_id,
      notes
    };

    const redemption = await qrCodeService.createRedemption(scan.qr_code_id, scan_id, redemptionData);

    res.status(201).json({
      success: true,
      message: 'Redemption created successfully',
      data: redemption
    });
  } catch (error) {
    next(error);
  }
});

// Process Redemption (Staff endpoint)
router.post('/redemption/:id/process', auth, [
  param('id').isUUID().withMessage('Invalid redemption ID'),
  body('store_id').optional().isUUID().withMessage('Invalid store ID')
], validateRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      throw new CustomError('User not found', 400);
    }

    const redemption = await qrCodeService.processRedemption(
      req.params.id, 
      userId, 
      req.body.store_id
    );

    res.json({
      success: true,
      message: 'Redemption processed successfully',
      data: redemption
    });
  } catch (error) {
    next(error);
  }
});

export default router;
