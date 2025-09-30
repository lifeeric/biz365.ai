/**
 * Real-Time Data Routes
 * Provides API endpoints for real-time data access
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';
import realTimeDataService from '../services/realTimeDataService';
import { validationResult, query } from 'express-validator';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// GET /api/real-time/campaigns - Get real-time campaign data
router.get('/campaigns', [
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  query('includeDeleted').optional().isBoolean().withMessage('Include deleted must be boolean')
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

    const options = {
      organizationId,
      userId,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      includeDeleted: req.query.includeDeleted === 'true'
    };

    const campaigns = await realTimeDataService.getCampaigns(options);

    res.json({
      success: true,
      data: {
        campaigns,
        total: campaigns.length,
        limit: options.limit,
        offset: options.offset
      },
      message: 'Real-time campaign data retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting real-time campaigns:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get campaign data'
    });
  }
});

// GET /api/real-time/customers - Get real-time customer data
router.get('/customers', [
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  query('includeDeleted').optional().isBoolean().withMessage('Include deleted must be boolean')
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

    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization authentication required'
      });
    }

    const options = {
      organizationId,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 100,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      includeDeleted: req.query.includeDeleted === 'true'
    };

    const customers = await realTimeDataService.getCustomers(options);

    res.json({
      success: true,
      data: {
        customers,
        total: customers.length,
        limit: options.limit,
        offset: options.offset
      },
      message: 'Real-time customer data retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting real-time customers:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer data'
    });
  }
});

// GET /api/real-time/analytics - Get real-time analytics data
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization authentication required'
      });
    }

    const options = {
      organizationId
    };

    const analytics = await realTimeDataService.getAnalytics(options);

    res.json({
      success: true,
      data: analytics,
      message: 'Real-time analytics data retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting real-time analytics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get analytics data'
    });
  }
});

// GET /api/real-time/whatsapp-chats - Get real-time WhatsApp chat data
router.get('/whatsapp-chats', [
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

    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization authentication required'
      });
    }

    const options = {
      organizationId,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0
    };

    const whatsappChats = await realTimeDataService.getWhatsAppChats(options);

    res.json({
      success: true,
      data: {
        chats: whatsappChats,
        total: whatsappChats.length,
        limit: options.limit,
        offset: options.offset
      },
      message: 'Real-time WhatsApp chat data retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting real-time WhatsApp chats:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get WhatsApp chat data'
    });
  }
});

// GET /api/real-time/memberships - Get real-time membership data
router.get('/memberships', [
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

    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization authentication required'
      });
    }

    const options = {
      organizationId,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 100,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0
    };

    const memberships = await realTimeDataService.getMemberships(options);

    res.json({
      success: true,
      data: {
        memberships,
        total: memberships.length,
        limit: options.limit,
        offset: options.offset
      },
      message: 'Real-time membership data retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting real-time memberships:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get membership data'
    });
  }
});

// GET /api/real-time/sync - Sync all real-time data
router.get('/sync', async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization authentication required'
      });
    }

    const options = {
      organizationId,
      userId
    };

    const syncData = await realTimeDataService.syncAllData(options);

    res.json({
      success: true,
      data: syncData,
      message: 'All real-time data synced successfully'
    });
  } catch (error) {
    console.error('Error syncing real-time data:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to sync real-time data'
    });
  }
});

// POST /api/real-time/events - Handle real-time events
router.post('/events', async (req: Request, res: Response) => {
  try {
    const { eventType, data } = req.body;

    if (!eventType || !data) {
      return res.status(400).json({
        success: false,
        message: 'Event type and data are required'
      });
    }

    await realTimeDataService.handleRealTimeEvent(eventType, data);

    res.json({
      success: true,
      message: 'Real-time event handled successfully'
    });
  } catch (error) {
    console.error('Error handling real-time event:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to handle real-time event'
    });
  }
});

// PUT /api/real-time/campaigns/:id/metrics - Update campaign metrics
router.put('/campaigns/:id/metrics', async (req: Request, res: Response) => {
  try {
    const campaignId = req.params.id;
    const metrics = req.body;

    if (!campaignId) {
      return res.status(400).json({
        success: false,
        message: 'Campaign ID is required'
      });
    }

    await realTimeDataService.updateCampaignMetrics(campaignId, metrics);

    res.json({
      success: true,
      message: 'Campaign metrics updated successfully'
    });
  } catch (error) {
    console.error('Error updating campaign metrics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to update campaign metrics'
    });
  }
});

// PUT /api/real-time/customers/:id/metrics - Update customer metrics
router.put('/customers/:id/metrics', async (req: Request, res: Response) => {
  try {
    const customerId = req.params.id;
    const metrics = req.body;

    if (!customerId) {
      return res.status(400).json({
        success: false,
        message: 'Customer ID is required'
      });
    }

    await realTimeDataService.updateCustomerMetrics(customerId, metrics);

    res.json({
      success: true,
      message: 'Customer metrics updated successfully'
    });
  } catch (error) {
    console.error('Error updating customer metrics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to update customer metrics'
    });
  }
});

export default router;
