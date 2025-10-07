/**
 * Customer Segmentation Routes
 * API endpoints for managing customer segmentation
 */

import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import autoSegmentationService from '../services/autoSegmentationService';
import customerInsightsService from '../services/customerInsightsService';

const router = Router();

/**
 * Get customer segments for an organization
 */
router.get('/segments', authenticateToken, async (req, res) => {
  try {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const segments = await customerInsightsService.getCustomerSegments(organizationId);
    res.json(segments);
  } catch (error) {
    console.error('Error getting customer segments:', error);
    res.status(500).json({ error: 'Failed to get customer segments' });
  }
});

/**
 * Get customers by segment
 */
router.get('/segments/:segmentId/customers', authenticateToken, async (req, res) => {
  try {
    const organizationId = req.user?.organizationId;
    const { segmentId } = req.params;
    const { limit = 20, offset = 0, startDate, endDate } = req.query;

    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const options = {
      organizationId,
      segmentId,
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined
    };

    const result = await customerInsightsService.getCustomersBySegment(options);
    res.json(result);
  } catch (error) {
    console.error('Error getting customers by segment:', error);
    res.status(500).json({ error: 'Failed to get customers by segment' });
  }
});

/**
 * Get segment statistics
 */
router.get('/segments/statistics', authenticateToken, async (req, res) => {
  try {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const statistics = await autoSegmentationService.getSegmentStatistics(organizationId);
    res.json(statistics);
  } catch (error) {
    console.error('Error getting segment statistics:', error);
    res.status(500).json({ error: 'Failed to get segment statistics' });
  }
});

/**
 * Bulk update segments for all customers
 */
router.post('/segments/bulk-update', authenticateToken, async (req, res) => {
  try {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const result = await autoSegmentationService.bulkUpdateSegments(organizationId);
    res.json(result);
  } catch (error) {
    console.error('Error bulk updating segments:', error);
    res.status(500).json({ error: 'Failed to bulk update segments' });
  }
});

/**
 * Get customer insights with segmentation
 */
router.get('/insights', authenticateToken, async (req, res) => {
  try {
    const organizationId = req.user?.organizationId;
    const { startDate, endDate } = req.query;

    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const options = {
      organizationId,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined
    };

    const insights = await customerInsightsService.getCustomerInsights(options);
    res.json(insights);
  } catch (error) {
    console.error('Error getting customer insights:', error);
    res.status(500).json({ error: 'Failed to get customer insights' });
  }
});

/**
 * Update specific customer segment
 */
router.put('/customers/:customerId/segment', authenticateToken, async (req, res) => {
  try {
    const organizationId = req.user?.organizationId;
    const { customerId } = req.params;
    const { segment } = req.body;

    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    if (!segment) {
      return res.status(400).json({ error: 'Segment is required' });
    }

    // Update customer segment
    const result = await autoSegmentationService.updateCustomerSegmentOnOrder(customerId, organizationId);
    res.json(result);
  } catch (error) {
    console.error('Error updating customer segment:', error);
    res.status(500).json({ error: 'Failed to update customer segment' });
  }
});

export default router;
