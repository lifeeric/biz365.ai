/**
 * Credit Routes
 * Comprehensive credit management API endpoints from Instruction 31
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';
import creditService from '../services/creditService';
import { validationResult, query, param, body } from 'express-validator';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/credits/me
 * Get current user's credit balances and recent ledger
 */
router.get('/me', async (req: Request, res: Response) => {
  try {
    const userId = (req as AuthenticatedRequest).user?.userId;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    const balances = await creditService.getUserCredits(userId, organizationId);
    const recentLedger = await creditService.getUserCreditLedger(userId, organizationId, {
      page: 1,
      size: 10
    });

    res.json({
      success: true,
      data: {
        balances,
        recentLedger: recentLedger.entries,
        totalLedgerEntries: recentLedger.total
      },
      message: 'User credits retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting user credits:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get user credits'
    });
  }
});

/**
 * GET /api/credits/me/ledger
 * Get user's credit ledger with filters
 */
router.get('/me/ledger', [
  query('from').optional().isISO8601().withMessage('From date must be valid ISO date'),
  query('to').optional().isISO8601().withMessage('To date must be valid ISO date'),
  query('channel').optional().isIn(['SMS', 'Email', 'WhatsApp']).withMessage('Invalid channel'),
  query('campaignId').optional().isUUID().withMessage('Campaign ID must be valid UUID'),
  query('action').optional().isIn(['send', 'schedule', 'refund', 'topup', 'deduction']).withMessage('Invalid action'),
  query('status').optional().isIn(['success', 'failed', 'partial', 'pending', 'refunded']).withMessage('Invalid status'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be positive integer'),
  query('size').optional().isInt({ min: 1, max: 100 }).withMessage('Size must be between 1 and 100')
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

    const userId = (req as AuthenticatedRequest).user?.userId;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    const {
      from,
      to,
      channel,
      campaignId,
      action,
      status,
      page = 1,
      size = 50
    } = req.query;

    const ledger = await creditService.getUserCreditLedger(userId, organizationId, {
      from: from ? new Date(from as string) : undefined,
      to: to ? new Date(to as string) : undefined,
      channel: channel as 'SMS' | 'Email' | 'WhatsApp',
      campaignId: campaignId as string,
      action: action as 'send' | 'schedule' | 'refund' | 'topup' | 'deduction',
      status: status as 'success' | 'failed' | 'partial' | 'pending' | 'refunded',
      page: parseInt(page as string),
      size: parseInt(size as string)
    });

    res.json({
      success: true,
      data: ledger,
      message: 'Credit ledger retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting credit ledger:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get credit ledger'
    });
  }
});

/**
 * POST /api/credits/deduct
 * Deduct credits atomically (internal use)
 */
router.post('/deduct', [
  body('campaignId').optional().isUUID().withMessage('Campaign ID must be valid UUID'),
  body('channel').isIn(['SMS', 'Email', 'WhatsApp']).withMessage('Invalid channel'),
  body('action').isIn(['send', 'schedule']).withMessage('Invalid action'),
  body('units').isInt({ min: 1 }).withMessage('Units must be positive integer'),
  body('batchSize').optional().isInt({ min: 1 }).withMessage('Batch size must be positive integer'),
  body('audienceSize').optional().isInt({ min: 1 }).withMessage('Audience size must be positive integer'),
  body('campaignName').optional().isString().withMessage('Campaign name must be string'),
  body('idempotencyKey').optional().isString().withMessage('Idempotency key must be string'),
  body('messageContent').optional().isString().withMessage('Message content must be string'),
  body('hasMedia').optional().isBoolean().withMessage('Has media must be boolean'),
  body('hasAttachments').optional().isBoolean().withMessage('Has attachments must be boolean')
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

    const userId = (req as AuthenticatedRequest).user?.userId;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    const result = await creditService.deductCredits({
      userId,
      organizationId,
      ...req.body
    });

    res.json({
      success: true,
      data: result,
      message: 'Credits deducted successfully'
    });
  } catch (error) {
    console.error('Error deducting credits:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to deduct credits'
    });
  }
});

/**
 * POST /api/credits/refund/:ledgerEntryId
 * Refund credits for a ledger entry
 */
router.post('/refund/:ledgerEntryId', [
  param('ledgerEntryId').isUUID().withMessage('Ledger entry ID must be valid UUID'),
  body('reason').notEmpty().withMessage('Refund reason is required')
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

    const userId = (req as AuthenticatedRequest).user?.userId;
    const { ledgerEntryId } = req.params;
    const { reason } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    await creditService.refundCredits(ledgerEntryId, reason, userId);

    res.json({
      success: true,
      message: 'Credits refunded successfully'
    });
  } catch (error) {
    console.error('Error refunding credits:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to refund credits'
    });
  }
});

// Admin routes (require admin authentication)
router.use((req: Request, res: Response, next) => {
  const userRole = (req as AuthenticatedRequest).user?.role;
  if (userRole !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }
  next();
});

/**
 * GET /api/credits/admin/usage
 * Get admin credit usage across all users
 */
router.get('/admin/usage', [
  query('search').optional().isString().withMessage('Search must be string'),
  query('from').optional().isISO8601().withMessage('From date must be valid ISO date'),
  query('to').optional().isISO8601().withMessage('To date must be valid ISO date'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be positive integer'),
  query('size').optional().isInt({ min: 1, max: 100 }).withMessage('Size must be between 1 and 100')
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

    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const {
      search,
      from,
      to,
      page = 1,
      size = 50
    } = req.query;

    const usage = await creditService.getAdminCreditUsage(organizationId, {
      search: search as string,
      from: from ? new Date(from as string) : undefined,
      to: to ? new Date(to as string) : undefined,
      page: parseInt(page as string),
      size: parseInt(size as string)
    });

    res.json({
      success: true,
      data: usage,
      message: 'Admin credit usage retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting admin credit usage:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get admin credit usage'
    });
  }
});

/**
 * GET /api/credits/admin/users/:userId/credits
 * Get specific user's credit balances (admin view)
 */
router.get('/admin/users/:userId/credits', [
  param('userId').isUUID().withMessage('User ID must be valid UUID')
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

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const { userId } = req.params;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const balances = await creditService.getUserCredits(userId, organizationId);

    res.json({
      success: true,
      data: balances,
      message: 'User credits retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting user credits:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get user credits'
    });
  }
});

/**
 * GET /api/credits/admin/users/:userId/ledger
 * Get specific user's credit ledger (admin view)
 */
router.get('/admin/users/:userId/ledger', [
  param('userId').isUUID().withMessage('User ID must be valid UUID'),
  query('from').optional().isISO8601().withMessage('From date must be valid ISO date'),
  query('to').optional().isISO8601().withMessage('To date must be valid ISO date'),
  query('channel').optional().isIn(['SMS', 'Email', 'WhatsApp']).withMessage('Invalid channel'),
  query('campaignId').optional().isUUID().withMessage('Campaign ID must be valid UUID'),
  query('action').optional().isIn(['send', 'schedule', 'refund', 'topup', 'deduction']).withMessage('Invalid action'),
  query('status').optional().isIn(['success', 'failed', 'partial', 'pending', 'refunded']).withMessage('Invalid status'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be positive integer'),
  query('size').optional().isInt({ min: 1, max: 100 }).withMessage('Size must be between 1 and 100')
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

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const { userId } = req.params;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const {
      from,
      to,
      channel,
      campaignId,
      action,
      status,
      page = 1,
      size = 50
    } = req.query;

    const ledger = await creditService.getUserCreditLedger(userId, organizationId, {
      from: from ? new Date(from as string) : undefined,
      to: to ? new Date(to as string) : undefined,
      channel: channel as 'SMS' | 'Email' | 'WhatsApp',
      campaignId: campaignId as string,
      action: action as 'send' | 'schedule' | 'refund' | 'topup' | 'deduction',
      status: status as 'success' | 'failed' | 'partial' | 'pending' | 'refunded',
      page: parseInt(page as string),
      size: parseInt(size as string)
    });

    res.json({
      success: true,
      data: ledger,
      message: 'User credit ledger retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting user credit ledger:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get user credit ledger'
    });
  }
});

/**
 * GET /api/credits/admin/rules
 * Get active credit rules
 */
router.get('/admin/rules', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const rules = await creditService.getActiveCreditRules(organizationId);

    res.json({
      success: true,
      data: rules,
      message: 'Credit rules retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting credit rules:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get credit rules'
    });
  }
});

export default router;
