import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import festivalEventService from '../services/festivalEventService';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// GET /api/events/upcoming - Get upcoming events
router.get('/upcoming', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;
    const daysAhead = parseInt(req.query.daysAhead as string) || 60;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const events = await festivalEventService.getUpcomingEvents(organizationId, daysAhead);

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/events/upcoming:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get upcoming events'
    });
  }
});

// GET /api/events/today - Get today's events
router.get('/today', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const events = await festivalEventService.getTodaysEvents(organizationId);

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/events/today:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get today\'s events'
    });
  }
});

// GET /api/events/range - Get events by date range
router.get('/range', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;
    const { startDate, endDate } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: 'Start date and end date are required'
      });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        error: 'Invalid date format'
      });
    }

    const events = await festivalEventService.getEventsByDateRange(organizationId, start, end);

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/events/range:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get events by date range'
    });
  }
});

// GET /api/events/:id/templates - Get templates for event
router.get('/:id/templates', async (req: Request, res: Response) => {
  try {
    const eventId = req.params.id;
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const templates = await festivalEventService.getEventTemplates(eventId, organizationId);

    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    console.error('Error in GET /api/events/:id/templates:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get event templates'
    });
  }
});

// POST /api/events/:id/templates/default - Create default templates for event
router.post('/:id/templates/default', async (req: Request, res: Response) => {
  try {
    const eventId = req.params.id;
    const organizationId = req.user?.organizationId;
    const { eventName } = req.body;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    if (!eventName) {
      return res.status(400).json({
        success: false,
        error: 'Event name is required'
      });
    }

    const templates = await festivalEventService.createDefaultEventTemplates(eventId, organizationId, eventName);

    res.status(201).json({
      success: true,
      data: templates,
      message: 'Default templates created successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/events/:id/templates/default:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create default templates'
    });
  }
});

// GET /api/events/analytics/performance - Get event performance analytics
router.get('/analytics/performance', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;
    const { startDate, endDate } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const dateRange = startDate && endDate ? {
      start: new Date(startDate as string),
      end: new Date(endDate as string)
    } : undefined;

    const analytics = await festivalEventService.getEventPerformanceAnalytics(organizationId, dateRange);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error in GET /api/events/analytics/performance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get event performance analytics'
    });
  }
});

// GET /api/events/search - Search events
router.get('/search', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;
    const { query } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Search query is required'
      });
    }

    const events = await festivalEventService.searchEvents(organizationId, query);

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    console.error('Error in GET /api/events/search:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search events'
    });
  }
});

// POST /api/events/cleanup - Remove expired events
router.post('/cleanup', async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        error: 'Organization ID required'
      });
    }

    const removedCount = await festivalEventService.removeExpiredEvents(organizationId);

    res.json({
      success: true,
      data: {
        removedCount
      },
      message: `${removedCount} expired events removed successfully`
    });
  } catch (error) {
    console.error('Error in POST /api/events/cleanup:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to remove expired events'
    });
  }
});

// GET /api/events/calendar - Get calendar events (US holidays/festivals)
router.get('/calendar', async (req: Request, res: Response) => {
  try {
    const { year } = req.query;
    const currentYear = year ? parseInt(year as string) : new Date().getFullYear();

    // This would typically return the US calendar events
    // For now, return a simplified response
    const calendarEvents = [
      {
        id: 'new_year',
        name: 'New Year\'s Day',
        date: `${currentYear}-01-01`,
        type: 'holiday',
        description: 'Start the new year with special offers'
      },
      {
        id: 'valentines',
        name: 'Valentine\'s Day',
        date: `${currentYear}-02-14`,
        type: 'festival',
        description: 'Love and romance themed campaigns'
      },
      {
        id: 'christmas',
        name: 'Christmas',
        date: `${currentYear}-12-25`,
        type: 'holiday',
        description: 'Christmas holiday campaigns'
      }
    ];

    res.json({
      success: true,
      data: calendarEvents
    });
  } catch (error) {
    console.error('Error in GET /api/events/calendar:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get calendar events'
    });
  }
});

export default router;
