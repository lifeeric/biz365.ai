/**
 * AOV & Frequency Routes
 * API endpoints for AOV and purchase frequency data
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';
import aovFrequencyService from '../services/aovFrequencyService';
import posWebhookService from '../services/posWebhookService';
import { validationResult, query, param, body } from 'express-validator';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/aov-frequency/customers/:id/metrics
 * Get AOV and frequency metrics for a specific customer
 */
router.get('/customers/:id/metrics', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID')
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

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const metrics = await aovFrequencyService.getCustomerMetrics(customerId, organizationId);

    if (!metrics) {
      return res.status(404).json({
        success: false,
        message: 'Customer metrics not found'
      });
    }

    res.json({
      success: true,
      data: {
        customerId: metrics.customerId,
        organizationId: metrics.organizationId,
        aov: {
          lifetime: metrics.lifetimeAov,
          last90Days: metrics.aov90d,
          last180Days: metrics.aov180d,
          last365Days: metrics.aov365d,
          trend: metrics.aovTrend
        },
        frequency: {
          lastGapDays: metrics.lastGapDays,
          avgGapDays: metrics.avgGapDays,
          medianGapDays: metrics.medianGapDays,
          gapStdDays: metrics.gapStdDays,
          type: metrics.frequencyType
        },
        orders: {
          total: metrics.totalOrders,
          totalSpent: metrics.totalSpent,
          firstOrderAt: metrics.firstOrderAt,
          lastOrderAt: metrics.lastOrderAt
        },
        updatedAt: metrics.updatedAt
      },
      message: 'Customer metrics retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customer metrics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer metrics'
    });
  }
});

/**
 * GET /api/aov-frequency/distributions
 * Get AOV and frequency distributions for organization
 */
router.get('/distributions', [
  query('from').optional().isISO8601().withMessage('From date must be valid ISO date'),
  query('to').optional().isISO8601().withMessage('To date must be valid ISO date')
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

    const { from, to } = req.query;
    const dateFrom = from ? new Date(from as string) : undefined;
    const dateTo = to ? new Date(to as string) : undefined;

    const distributions = await aovFrequencyService.getAOVFrequencyDistributions(
      organizationId,
      dateFrom,
      dateTo
    );

    res.json({
      success: true,
      data: distributions,
      message: 'AOV and frequency distributions retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting distributions:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get distributions'
    });
  }
});

/**
 * GET /api/aov-frequency/customers/:id/orders
 * Get order history for a customer
 */
router.get('/customers/:id/orders', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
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

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const orders = await posWebhookService.getCustomerOrderHistory(customerId, organizationId, limit);

    res.json({
      success: true,
      data: {
        customerId,
        orders: orders.map(order => ({
          id: order.id,
          orderNumber: order.orderNumber,
          amount: order.amount,
          currency: order.currency,
          status: order.status,
          orderDate: order.orderDate,
          paymentMethod: order.paymentMethod,
          items: order.items,
          metadata: order.metadata
        })),
        totalOrders: orders.length
      },
      message: 'Customer order history retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customer orders:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer orders'
    });
  }
});

/**
 * GET /api/aov-frequency/statistics
 * Get order statistics for organization
 */
router.get('/statistics', [
  query('from').optional().isISO8601().withMessage('From date must be valid ISO date'),
  query('to').optional().isISO8601().withMessage('To date must be valid ISO date')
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

    const { from, to } = req.query;
    const dateFrom = from ? new Date(from as string) : undefined;
    const dateTo = to ? new Date(to as string) : undefined;

    const statistics = await posWebhookService.getOrderStatistics(organizationId, dateFrom, dateTo);

    res.json({
      success: true,
      data: statistics,
      message: 'Order statistics retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting order statistics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get order statistics'
    });
  }
});

/**
 * POST /api/aov-frequency/webhook/pos
 * POS webhook endpoint for real-time order processing
 */
router.post('/webhook/pos', [
  body('eventType').isIn(['order.created', 'order.updated', 'order.cancelled', 'order.refunded']).withMessage('Invalid event type'),
  body('orderId').notEmpty().withMessage('Order ID is required'),
  body('orderData').isObject().withMessage('Order data is required'),
  body('orderData.customerId').notEmpty().withMessage('Customer ID is required'),
  body('orderData.organizationId').notEmpty().withMessage('Organization ID is required'),
  body('orderData.orderNumber').notEmpty().withMessage('Order number is required'),
  body('orderData.amount').isNumeric().withMessage('Amount must be numeric'),
  body('timestamp').notEmpty().withMessage('Timestamp is required')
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

    const payload = req.body as any;
    const result = await posWebhookService.processWebhook(payload);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error processing POS webhook:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error processing webhook'
    });
  }
});

/**
 * POST /api/aov-frequency/customers/:id/refresh
 * Manually refresh customer metrics
 */
router.post('/customers/:id/refresh', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID')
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

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const metrics = await aovFrequencyService.updateCustomerMetrics(customerId, organizationId);

    res.json({
      success: true,
      data: {
        customerId: metrics.customerId,
        organizationId: metrics.organizationId,
        aov: {
          lifetime: metrics.lifetimeAov,
          last90Days: metrics.aov90d,
          last180Days: metrics.aov180d,
          last365Days: metrics.aov365d,
          trend: metrics.aovTrend
        },
        frequency: {
          lastGapDays: metrics.lastGapDays,
          avgGapDays: metrics.avgGapDays,
          medianGapDays: metrics.medianGapDays,
          gapStdDays: metrics.gapStdDays,
          type: metrics.frequencyType
        },
        orders: {
          total: metrics.totalOrders,
          totalSpent: metrics.totalSpent,
          firstOrderAt: metrics.firstOrderAt,
          lastOrderAt: metrics.lastOrderAt
        },
        updatedAt: metrics.updatedAt
      },
      message: 'Customer metrics refreshed successfully'
    });
  } catch (error) {
    console.error('Error refreshing customer metrics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to refresh customer metrics'
    });
  }
});

export default router;
