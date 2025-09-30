import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import customerSegmentationService from '../services/customerSegmentationService';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// GET /api/segments - Get all segments for organization
router.get('/', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const segments = await customerSegmentationService.getSegments(organizationId);

    res.json({
      success: true,
      data: segments
    });
  } catch (error) {
    console.error('Error in GET /api/segments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get customer segments'
    });
  }
});

// GET /api/segments/initialize - Initialize default segments
router.get('/initialize', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const segments = await customerSegmentationService.initializeDefaultSegments(organizationId);

    res.json({
      success: true,
      data: segments,
      message: 'Default segments initialized successfully'
    });
  } catch (error) {
    console.error('Error in GET /api/segments/initialize:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initialize default segments'
    });
  }
});

// GET /api/segments/:id - Get segment by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const segmentId = req.params.id;
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const segment = await customerSegmentationService.getSegmentById(segmentId, organizationId);

    if (!segment) {
      return res.status(404).json({
        success: false,
        error: 'Segment not found'
      });
    }

    res.json({
      success: true,
      data: segment
    });
  } catch (error) {
    console.error('Error in GET /api/segments/:id:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get segment'
    });
  }
});

// PUT /api/segments/:id - Update segment
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const segmentId = req.params.id;
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const segment = await customerSegmentationService.updateSegment(segmentId, organizationId, req.body);

    if (!segment) {
      return res.status(404).json({
        success: false,
        error: 'Segment not found'
      });
    }

    res.json({
      success: true,
      data: segment,
      message: 'Segment updated successfully'
    });
  } catch (error) {
    console.error('Error in PUT /api/segments/:id:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update segment'
    });
  }
});

// GET /api/segments/:id/customers - Get customers for segment
router.get('/:id/customers', async (req: Request, res: Response) => {
  try {
    const segmentId = req.params.id;
    const organizationId = req.user?.organizationId;
    const limit = parseInt(req.query.limit as string) || 100;
    const offset = parseInt(req.query.offset as string) || 0;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const customers = await customerSegmentationService.getCustomersForSegment(segmentId, organizationId, limit, offset);

    res.json({
      success: true,
      data: customers
    });
  } catch (error) {
    console.error('Error in GET /api/segments/:id/customers:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get customers for segment'
    });
  }
});

// POST /api/segments/:id/calculate - Calculate customer count for segment
router.post('/:id/calculate', async (req: Request, res: Response) => {
  try {
    const segmentId = req.params.id;
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const count = await customerSegmentationService.calculateSegmentCustomerCount(segmentId, organizationId);

    res.json({
      success: true,
      data: {
        segmentId,
        customerCount: count
      },
      message: 'Customer count calculated successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/segments/:id/calculate:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate customer count'
    });
  }
});

// POST /api/segments/update-all-counts - Update all segment counts
router.post('/update-all-counts', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    await customerSegmentationService.updateAllSegmentCounts(organizationId);

    res.json({
      success: true,
      message: 'All segment counts updated successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/segments/update-all-counts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update segment counts'
    });
  }
});

// GET /api/segments/statistics - Get segment statistics
router.get('/statistics', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const statistics = await customerSegmentationService.getSegmentStatistics(organizationId);

    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    console.error('Error in GET /api/segments/statistics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get segment statistics'
    });
  }
});

// POST /api/segments/custom - Create custom segment
router.post('/custom', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const segmentData = {
      ...req.body,
      organizationId
    };

    const segment = await customerSegmentationService.createCustomSegment(organizationId, segmentData);

    res.status(201).json({
      success: true,
      data: segment,
      message: 'Custom segment created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/segments/custom:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create custom segment'
    });
  }
});

// DELETE /api/segments/:id - Delete custom segment
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const segmentId = req.params.id;
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const deleted = await customerSegmentationService.deleteCustomSegment(segmentId, organizationId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Segment not found or cannot be deleted'
      });
    }

    res.json({
      success: true,
      message: 'Segment deleted successfully'
    });
  } catch (error) {
    console.error('Error in DELETE /api/segments/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete segment'
    });
  }
});

// GET /api/segments/analytics/performance - Get segment performance analytics
router.get('/analytics/performance', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const analytics = await customerSegmentationService.getSegmentPerformanceAnalytics(organizationId);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error in GET /api/segments/analytics/performance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get segment performance analytics'
    });
  }
});

export default router;
