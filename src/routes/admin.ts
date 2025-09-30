import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import adminCampaignService from '../services/adminCampaignService';
import { isAdmin } from '../middleware/adminAuth';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);
router.use(isAdmin);

// GET /api/admin/events - Get all events for organization
router.get('/events', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const events = await adminCampaignService.getEvents(organizationId);

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/admin/events:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get events'
    });
  }
});

// GET /api/admin/events/upcoming - Get upcoming events
router.get('/events/upcoming', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const events = await adminCampaignService.getUpcomingEvents(organizationId);

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/admin/events/upcoming:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get upcoming events'
    });
  }
});

// POST /api/admin/events - Create new event
router.post('/events', async (req: Request, res: Response) => {
  try {
    const adminUserId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!adminUserId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const eventData = {
      ...req.body,
      organizationId
    };

    const event = await adminCampaignService.createEvent(eventData, adminUserId);

    res.status(201).json({
      success: true,
      data: event,
      message: 'Event created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/admin/events:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create event'
    });
  }
});

// PUT /api/admin/events/:id - Update event
router.put('/events/:id', async (req: Request, res: Response) => {
  try {
    const adminUserId = req.user?.userId;
    const eventId = req.params.id;

    if (!adminUserId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const event = await adminCampaignService.updateEvent(eventId, req.body, adminUserId);

    if (!event) {
      return res.status(404).json({
        success: false,
        error: 'Event not found'
      });
    }

    res.json({
      success: true,
      data: event,
      message: 'Event updated successfully'
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/events/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update event'
    });
  }
});

// DELETE /api/admin/events/:id - Delete event
router.delete('/events/:id', async (req: Request, res: Response) => {
  try {
    const adminUserId = req.user?.userId;
    const eventId = req.params.id;

    if (!adminUserId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const deleted = await adminCampaignService.deleteEvent(eventId, adminUserId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Event not found'
      });
    }

    res.json({
      success: true,
      message: 'Event deleted successfully'
    });
  } catch (error) {
    console.error('Error in DELETE /api/admin/events/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete event'
    });
  }
});

// GET /api/admin/events/:id/templates - Get templates for event
router.get('/events/:id/templates', async (req: Request, res: Response) => {
  try {
    const eventId = req.params.id;
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const templates = await adminCampaignService.getTemplates(eventId, organizationId);

    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    console.error('Error in GET /api/admin/events/:id/templates:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get templates'
    });
  }
});

// POST /api/admin/templates - Create template
router.post('/templates', async (req: Request, res: Response) => {
  try {
    const adminUserId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!adminUserId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const templateData = {
      ...req.body,
      organizationId
    };

    const template = await adminCampaignService.createTemplate(templateData, adminUserId);

    res.status(201).json({
      success: true,
      data: template,
      message: 'Template created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/admin/templates:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create template'
    });
  }
});

// PUT /api/admin/templates/:id - Update template
router.put('/templates/:id', async (req: Request, res: Response) => {
  try {
    const adminUserId = req.user?.userId;
    const templateId = req.params.id;

    if (!adminUserId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const template = await adminCampaignService.updateTemplate(templateId, req.body, adminUserId);

    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    res.json({
      success: true,
      data: template,
      message: 'Template updated successfully'
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/templates/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update template'
    });
  }
});

// DELETE /api/admin/templates/:id - Delete template
router.delete('/templates/:id', async (req: Request, res: Response) => {
  try {
    const adminUserId = req.user?.userId;
    const templateId = req.params.id;

    if (!adminUserId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const deleted = await adminCampaignService.deleteTemplate(templateId, adminUserId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    res.json({
      success: true,
      message: 'Template deleted successfully'
    });
  } catch (error) {
    console.error('Error in DELETE /api/admin/templates/:id:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete template'
    });
  }
});

// GET /api/admin/actions - Get admin actions history
router.get('/actions', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const actions = await adminCampaignService.getAdminActions(organizationId, limit, offset);

    res.json({
      success: true,
      data: actions
    });
  } catch (error) {
    console.error('Error in GET /api/admin/actions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get admin actions'
    });
  }
});

// GET /api/admin/analytics - Get organization analytics
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const dateRange = req.query.dateRange ? JSON.parse(req.query.dateRange as string) : undefined;
    const analytics = await adminCampaignService.getOrganizationCampaignAnalytics(organizationId, dateRange);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error in GET /api/admin/analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get analytics'
    });
  }
});

// GET /api/admin/user-engagement - Get user engagement metrics
router.get('/user-engagement', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const metrics = await adminCampaignService.getUserEngagementMetrics(organizationId);

    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    console.error('Error in GET /api/admin/user-engagement:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user engagement metrics'
    });
  }
});

export default router;