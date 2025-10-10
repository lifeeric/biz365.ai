/**
 * Loyalty Engine API Routes
 * POS-Driven, Mobile-Number Keyed System
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import LoyaltyService from '../services/loyaltyService';
import { pool } from '../db/pg';

const router = Router();

// =============================================
// POS WEBHOOK ENDPOINTS (No auth for POS systems)
// =============================================

/**
 * POST /api/loyalty/pos/sale - Process POS sale and award points
 * Webhook endpoint for POS systems
 */
router.post('/pos/sale', async (req: Request, res: Response) => {
  try {
    const {
      organizationId,
      vendorId,
      receiptId,
      customerMobile,
      amount,
      currency,
      posVendor,
      posTimestamp,
      apiKey, // POS authentication
      metadata
    } = req.body;

    // Basic validation
    if (!organizationId || !receiptId || !customerMobile || !amount || !currency) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: organizationId, receiptId, customerMobile, amount, currency'
      });
    }

    // TODO: Verify API key for POS authentication
    // For now, trust the organizationId from request

    // Process the sale
    const result = await LoyaltyService.processPOSSale({
      organizationId,
      vendorId,
      receiptId,
      customerMobile,
      amount: parseFloat(amount),
      currency,
      posVendor,
      posTimestamp: posTimestamp ? new Date(posTimestamp) : new Date(),
      metadata
    });

    res.json({
      success: result.success,
      message: result.message,
      data: result
    });

  } catch (error) {
    console.error('Error in POST /api/loyalty/pos/sale:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process POS sale',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/loyalty/pos/refund - Process POS refund and revoke points
 */
router.post('/pos/refund', async (req: Request, res: Response) => {
  try {
    const {
      organizationId,
      originalReceiptId,
      refundAmount,
      refundReceiptId,
      apiKey
    } = req.body;

    if (!organizationId || !originalReceiptId || !refundAmount || !refundReceiptId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: organizationId, originalReceiptId, refundAmount, refundReceiptId'
      });
    }

    // Process the refund
    const result = await LoyaltyService.processRefund(
      organizationId,
      originalReceiptId,
      parseFloat(refundAmount),
      refundReceiptId
    );

    res.json({
      success: true,
      message: result.message,
      data: result
    });

  } catch (error) {
    console.error('Error in POST /api/loyalty/pos/refund:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process refund',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// =============================================
// VENDOR/USER ENDPOINTS (Authenticated)
// =============================================

// Apply authentication to vendor endpoints
router.use(authenticateToken);

/**
 * GET /api/loyalty/balance - Get customer loyalty balance by mobile
 */
router.get('/balance', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { mobile, vendorId } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    if (!mobile) {
      return res.status(400).json({
        success: false,
        error: 'Customer mobile number required'
      });
    }

    const balance = await LoyaltyService.getBalanceByMobile(
      mobile as string,
      organizationId,
      vendorId as string
    );

    if (!balance) {
      return res.status(404).json({
        success: false,
        error: 'Customer not found or no loyalty activity'
      });
    }

    res.json({
      success: true,
      data: balance
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/balance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get loyalty balance',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/loyalty/ledger - Get customer loyalty transaction history
 */
router.get('/ledger', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { customerId, vendorId, from, to, limit = 50, offset = 0 } = req.query;

    if (!organizationId || !customerId) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID and customer ID required'
      });
    }

    const ledger = await LoyaltyService.getLedger(
      customerId as string,
      organizationId,
      {
        vendorId: vendorId as string,
        from: from ? new Date(from as string) : undefined,
        to: to ? new Date(to as string) : undefined,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      }
    );

    res.json({
      success: true,
      data: ledger,
      total: ledger.length
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/ledger:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get loyalty ledger',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/loyalty/analytics - Get loyalty analytics for organization
 */
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { vendorId, from, to } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const analytics = await LoyaltyService.getAnalytics(
      organizationId,
      vendorId as string,
      from ? new Date(from as string) : undefined,
      to ? new Date(to as string) : undefined
    );

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get loyalty analytics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/loyalty/top-customers - Get top customers by loyalty points
 */
router.get('/top-customers', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { vendorId, limit = 10 } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const topCustomers = await LoyaltyService.getTopCustomers(
      organizationId,
      vendorId as string,
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: topCustomers
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/top-customers:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get top customers',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// =============================================
// ADMIN ENDPOINTS
// =============================================

/**
 * PUT /api/loyalty/admin/rules - Create or update loyalty earning rule
 */
router.put('/admin/rules', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    if (!organizationId || !userId) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    // Check if user has admin privileges
    if (userRole !== 'owner' && userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Admin privileges required to manage loyalty rules'
      });
    }

    const {
      vendorId,
      ratioSpend,
      ratioPoints,
      currency,
      description
    } = req.body;

    if (!ratioSpend || !ratioPoints) {
      return res.status(400).json({
        success: false,
        error: 'ratioSpend and ratioPoints are required'
      });
    }

    const rule = await LoyaltyService.createOrUpdateRule({
      organizationId,
      vendorId,
      ratioSpend: parseFloat(ratioSpend),
      ratioPoints: parseFloat(ratioPoints),
      currency: currency || 'USD',
      description,
      createdBy: userId
    });

    res.json({
      success: true,
      message: 'Loyalty rule created successfully',
      data: rule
    });

  } catch (error) {
    console.error('Error in PUT /api/loyalty/admin/rules:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create loyalty rule',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/loyalty/admin/rules - Get all loyalty rules
 */
router.get('/admin/rules', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { vendorId, includeInactive = false } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    let query = `
      SELECT *
      FROM app.loyalty_rules
      WHERE organization_id = $1
    `;

    const values: any[] = [organizationId];
    let paramIndex = 2;

    if (vendorId) {
      query += ` AND vendor_id = $${paramIndex}`;
      values.push(vendorId);
      paramIndex++;
    }

    if (includeInactive === 'false') {
      query += ` AND is_active = TRUE`;
    }

    query += ` ORDER BY version DESC, created_at DESC`;

    const result = await pool.query(query, values);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/admin/rules:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get loyalty rules',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/loyalty/admin/usage - Get loyalty usage statistics
 */
router.get('/admin/usage', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { vendorId, from, to } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const analytics = await LoyaltyService.getAnalytics(
      organizationId,
      vendorId as string,
      from ? new Date(from as string) : undefined,
      to ? new Date(to as string) : undefined
    );

    const topCustomers = await LoyaltyService.getTopCustomers(
      organizationId,
      vendorId as string,
      10
    );

    res.json({
      success: true,
      data: {
        analytics,
        topCustomers
      }
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/admin/usage:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get loyalty usage statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/loyalty/admin/queue - Get POS processing queue status
 */
router.get('/admin/queue', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { status = 'pending' } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const queueResult = await pool.query(`
      SELECT *
      FROM app.loyalty_pos_queue
      WHERE organization_id = $1
      AND status = $2
      ORDER BY created_at DESC
      LIMIT 100
    `, [organizationId, status]);

    res.json({
      success: true,
      data: queueResult.rows,
      total: queueResult.rows.length
    });

  } catch (error) {
    console.error('Error in GET /api/loyalty/admin/queue:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get POS queue',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/loyalty/admin/retry-queue - Retry failed POS transactions
 */
router.post('/admin/retry-queue/:queueId', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { queueId } = req.params;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    // Get queued transaction
    const queuedTx = await pool.query(`
      SELECT * FROM app.loyalty_pos_queue
      WHERE id = $1 AND organization_id = $2
    `, [queueId, organizationId]);

    if (queuedTx.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Queued transaction not found'
      });
    }

    const tx = queuedTx.rows[0];

    // Retry processing
    const result = await LoyaltyService.processPOSSale({
      organizationId: tx.organization_id,
      vendorId: tx.vendor_id,
      receiptId: tx.receipt_id,
      customerMobile: tx.customer_mobile,
      amount: tx.amount,
      currency: tx.currency,
      posVendor: tx.pos_vendor,
      posTimestamp: tx.pos_timestamp,
      metadata: tx.raw_data
    });

    res.json({
      success: true,
      message: 'Transaction retry completed',
      data: result
    });

  } catch (error) {
    console.error('Error in POST /api/loyalty/admin/retry-queue:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retry transaction',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;
