/**
 * Customer Insights Routes
 * Provides API endpoints for customer segmentation and analytics
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';
import customerInsightsService from '../services/customerInsightsService';
import { validationResult, query, param } from 'express-validator';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/customer-insights/overview
 * Get customer insights overview with metrics and trends
 */
router.get('/overview', [
  query('startDate').optional().isISO8601().withMessage('Start date must be valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be valid ISO date'),
  query('period').optional().isIn(['daily', 'weekly', 'monthly']).withMessage('Period must be daily, weekly, or monthly')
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

    const { startDate, endDate, period } = req.query;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const insights = await customerInsightsService.getCustomerInsights({
      organizationId,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      period: period as 'daily' | 'weekly' | 'monthly' || 'monthly'
    });

    res.json({
      success: true,
      data: insights,
      message: 'Customer insights retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customer insights overview:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer insights'
    });
  }
});

/**
 * GET /api/customer-insights/segments
 * Get all customer segments configuration
 */
router.get('/segments', async (req: Request, res: Response) => {
  try {
    const segments = customerInsightsService.getSegments();

    res.json({
      success: true,
      data: segments,
      message: 'Customer segments retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customer segments:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer segments'
    });
  }
});

/**
 * GET /api/customer-insights/customers
 * Get customers by segment with filtering and pagination
 */
router.get('/customers', [
  query('segmentId').optional().isString().withMessage('Segment ID must be a string'),
  query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  query('startDate').optional().isISO8601().withMessage('Start date must be valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be valid ISO date')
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

    const { segmentId, limit, offset, startDate, endDate } = req.query;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const result = await customerInsightsService.getCustomersBySegment({
      organizationId,
      segmentId: segmentId as string,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined
    });

    res.json({
      success: true,
      data: {
        customers: result.customers,
        total: result.total,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      },
      message: 'Customers retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customers by segment:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customers'
    });
  }
});

/**
 * GET /api/customer-insights/customers/:segmentId
 * Get customers for a specific segment
 */
router.get('/customers/:segmentId', [
  param('segmentId').isString().withMessage('Segment ID is required'),
  query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  query('startDate').optional().isISO8601().withMessage('Start date must be valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be valid ISO date')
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

    const { segmentId } = req.params;
    const { limit, offset, startDate, endDate } = req.query;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const result = await customerInsightsService.getCustomersBySegment({
      organizationId,
      segmentId,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined
    });

    res.json({
      success: true,
      data: {
        customers: result.customers,
        total: result.total,
        segmentId,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      },
      message: `Customers for segment ${segmentId} retrieved successfully`
    });
  } catch (error) {
    console.error('Error getting customers for segment:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customers for segment'
    });
  }
});

/**
 * POST /api/customer-insights/export
 * Export customer data in CSV or PDF format
 */
router.post('/export', [
  query('format').isIn(['csv', 'pdf']).withMessage('Format must be csv or pdf'),
  query('segmentId').optional().isString().withMessage('Segment ID must be a string'),
  query('startDate').optional().isISO8601().withMessage('Start date must be valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be valid ISO date')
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

    const { format, segmentId, startDate, endDate } = req.query;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const exportData = await customerInsightsService.exportCustomerData({
      organizationId,
      segmentId: segmentId as string,
      format: format as 'csv' | 'pdf',
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined
    });

    const filename = `customer-insights-${segmentId || 'all'}-${new Date().toISOString().split('T')[0]}.${format}`;
    
    res.setHeader('Content-Type', format === 'csv' ? 'text/csv' : 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(exportData);
  } catch (error) {
    console.error('Error exporting customer data:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to export customer data'
    });
  }
});

/**
 * GET /api/customer-insights/comparison
 * Get comparison data between segments or time periods
 */
router.get('/comparison', [
  query('type').isIn(['segments', 'periods']).withMessage('Type must be segments or periods'),
  query('segments').optional().isString().withMessage('Segments must be comma-separated string'),
  query('startDate').optional().isISO8601().withMessage('Start date must be valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be valid ISO date'),
  query('compareStartDate').optional().isISO8601().withMessage('Compare start date must be valid ISO date'),
  query('compareEndDate').optional().isISO8601().withMessage('Compare end date must be valid ISO date')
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

    const { type, segments, startDate, endDate, compareStartDate, compareEndDate } = req.query;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    let comparisonData: any = {};

    if (type === 'segments') {
      // Compare different segments
      const segmentIds = segments ? (segments as string).split(',') : [];
      comparisonData = await customerInsightsService.compareSegments(organizationId, segmentIds, {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined
      });
    } else if (type === 'periods') {
      // Compare different time periods
      comparisonData = await customerInsightsService.comparePeriods(organizationId, {
        current: {
          startDate: startDate ? new Date(startDate as string) : undefined,
          endDate: endDate ? new Date(endDate as string) : undefined
        },
        compare: {
          startDate: compareStartDate ? new Date(compareStartDate as string) : undefined,
          endDate: compareEndDate ? new Date(compareEndDate as string) : undefined
        }
      });
    }

    res.json({
      success: true,
      data: comparisonData,
      message: 'Comparison data retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting comparison data:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get comparison data'
    });
  }
});

/**
 * Compare segments
 */
async function compareSegments(organizationId: string, segmentIds: string[], dateFilter: any): Promise<any> {
  const comparison: any = {};
  
  for (const segmentId of segmentIds) {
    const segmentData = await customerInsightsService.getCustomersBySegment({
      organizationId,
      segmentId,
      limit: 10000,
      startDate: dateFilter.startDate,
      endDate: dateFilter.endDate
    });
    
    comparison[segmentId] = {
      count: segmentData.customers.length,
      totalValue: segmentData.customers.reduce((sum, c) => sum + c.totalSpent, 0),
      avgValue: segmentData.customers.length > 0 
        ? segmentData.customers.reduce((sum, c) => sum + c.totalSpent, 0) / segmentData.customers.length 
        : 0
    };
  }
  
  return comparison;
}

/**
 * Compare time periods
 */
async function comparePeriods(organizationId: string, periods: any): Promise<any> {
  const currentInsights = await customerInsightsService.getCustomerInsights({
    organizationId,
    startDate: periods.current.startDate,
    endDate: periods.current.endDate
  });
  
  const compareInsights = await customerInsightsService.getCustomerInsights({
    organizationId,
    startDate: periods.compare.startDate,
    endDate: periods.compare.endDate
  });
  
  return {
    current: currentInsights,
    compare: compareInsights,
    changes: {
      totalCustomers: currentInsights.totalCustomers - compareInsights.totalCustomers,
      newCustomers: currentInsights.newCustomers - compareInsights.newCustomers,
      activeCustomers: currentInsights.activeCustomers - compareInsights.activeCustomers,
      averageOrderValue: currentInsights.averageOrderValue - compareInsights.averageOrderValue,
      retentionRate: currentInsights.retentionRate - compareInsights.retentionRate
    }
  };
}

export default router;
