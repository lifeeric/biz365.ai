import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import adminCampaignService from '../services/adminCampaignService';
import { isAdmin } from '../middleware/adminAuth';
import { AuthenticatedRequest } from '../types/auth';
import { body, validationResult } from 'express-validator';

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

// =====================================================
// ADMIN CALENDAR ENDPOINTS (Instruction No. 26)
// =====================================================

// GET /api/admin/calendar/events - Get calendar events for admin calendar view
router.get('/calendar/events', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId;
    const { startDate, endDate, year, month } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    // Get events for calendar view (3 months ahead from current date)
    const events = await adminCampaignService.getCalendarEvents(
      organizationId,
      startDate as string,
      endDate as string,
      year as string,
      month as string
    );

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/admin/calendar/events:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get calendar events'
    });
  }
});

// POST /api/admin/calendar/events/single-day - Create single-day event
router.post('/calendar/events/single-day', [
  body('eventName').notEmpty().withMessage('Event name is required'),
  body('eventTitle').notEmpty().withMessage('Event title is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('eventDate').isISO8601().withMessage('Valid event date is required'),
  body('eventType').isIn(['festival', 'custom', 'weekly']).withMessage('Valid event type is required'),
  body('bannerImage').optional().isObject().withMessage('Banner image must be an object')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const adminUserId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!adminUserId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const { eventName, eventTitle, description, eventDate, eventType, bannerImage } = req.body;

    // Validate date is today or future (within 3 months)
    const selectedDate = new Date(eventDate);
    const today = new Date();
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(today.getMonth() + 3);

    if (selectedDate < today) {
      return res.status(400).json({
        success: false,
        error: 'Event date must be today or a future date'
      });
    }

    if (selectedDate > threeMonthsFromNow) {
      return res.status(400).json({
        success: false,
        error: 'Event date cannot be more than 3 months in the future'
      });
    }

    const eventData = {
      organizationId,
      eventName,
      eventType,
      startDate: selectedDate,
      endDate: selectedDate, // Single day event
      description,
      bannerImage,
      createdBy: adminUserId,
      isActive: true
    };

    const event = await adminCampaignService.createEvent(eventData, adminUserId);

    res.status(201).json({
      success: true,
      data: event,
      message: 'Single-day event created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/admin/calendar/events/single-day:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create single-day event'
    });
  }
});

// POST /api/admin/calendar/events/long-event - Create long event (multi-day)
router.post('/calendar/events/long-event', [
  body('eventName').notEmpty().withMessage('Event name is required'),
  body('eventTitle').notEmpty().withMessage('Event title is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate').isISO8601().withMessage('Valid end date is required'),
  body('eventType').isIn(['festival', 'custom', 'weekly']).withMessage('Valid event type is required'),
  body('bannerImage').optional().isObject().withMessage('Banner image must be an object')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const adminUserId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!adminUserId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required'
      });
    }

    const { eventName, eventTitle, description, startDate, endDate, eventType, bannerImage } = req.body;

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(today.getMonth() + 3);

    if (start < today) {
      return res.status(400).json({
        success: false,
        error: 'Start date must be today or a future date'
      });
    }

    if (end < start) {
      return res.status(400).json({
        success: false,
        error: 'End date must be after start date'
      });
    }

    if (start > threeMonthsFromNow || end > threeMonthsFromNow) {
      return res.status(400).json({
        success: false,
        error: 'Event dates cannot be more than 3 months in the future'
      });
    }

    const eventData = {
      organizationId,
      eventName,
      eventType,
      startDate: start,
      endDate: end,
      description,
      bannerImage,
      createdBy: adminUserId,
      isActive: true
    };

    const event = await adminCampaignService.createEvent(eventData, adminUserId);

    res.status(201).json({
      success: true,
      data: event,
      message: 'Long event created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/admin/calendar/events/long-event:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create long event'
    });
  }
});

// GET /api/admin/calendar/date-range - Get available date range for calendar
router.get('/calendar/date-range', async (req: Request, res: Response) => {
  try {
    const today = new Date();
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(today.getMonth() + 3);

    res.json({
      success: true,
      data: {
        minDate: today.toISOString().split('T')[0],
        maxDate: threeMonthsFromNow.toISOString().split('T')[0],
        today: today.toISOString().split('T')[0]
      }
    });
  } catch (error) {
    console.error('Error in GET /api/admin/calendar/date-range:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get date range'
    });
  }
});

export default router;