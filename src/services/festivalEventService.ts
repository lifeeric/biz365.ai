import { Op } from 'sequelize';
import { CampaignEventAttributes, CampaignEventCreationAttributes } from '../models/CampaignEvent';
import { CampaignTemplateAttributes, CampaignTemplateCreationAttributes } from '../models/CampaignTemplate';

// Get models from global scope
const CampaignEvent = (global as any).CampaignEvent;
const CampaignTemplate = (global as any).CampaignTemplate;

export interface CalendarEvent {
  id: string;
  name: string;
  date: Date;
  type: 'holiday' | 'festival' | 'seasonal' | 'custom';
  country: string;
  description?: string;
  isRecurring: boolean;
  duration: number; // days
}

export interface FestivalTemplate {
  templateId: string;
  templateType: 'no_discount' | 'free_item' | 'discount_price' | 'discount_percentage';
  title: string;
  description: string;
  designConfig: any;
  templateConfig: any;
}

export class FestivalEventService {
  
  // US Calendar Events (Instructions 5-6)
  private readonly US_CALENDAR_EVENTS: CalendarEvent[] = [
    {
      id: 'new_year',
      name: 'New Year\'s Day',
      date: new Date(2025, 0, 1),
      type: 'holiday',
      country: 'US',
      description: 'Start the new year with special offers',
      isRecurring: true,
      duration: 1
    },
    {
      id: 'valentines',
      name: 'Valentine\'s Day',
      date: new Date(2025, 1, 14),
      type: 'festival',
      country: 'US',
      description: 'Love and romance themed campaigns',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'presidents_day',
      name: 'Presidents\' Day',
      date: new Date(2025, 1, 17),
      type: 'holiday',
      country: 'US',
      description: 'Presidents\' Day sales',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'st_patricks',
      name: 'St. Patrick\'s Day',
      date: new Date(2025, 2, 17),
      type: 'festival',
      country: 'US',
      description: 'Green themed celebrations',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'easter',
      name: 'Easter',
      date: new Date(2025, 3, 20),
      type: 'holiday',
      country: 'US',
      description: 'Easter themed campaigns',
      isRecurring: true,
      duration: 7
    },
    {
      id: 'mothers_day',
      name: 'Mother\'s Day',
      date: new Date(2025, 4, 11),
      type: 'festival',
      country: 'US',
      description: 'Honor mothers with special offers',
      isRecurring: true,
      duration: 7
    },
    {
      id: 'memorial_day',
      name: 'Memorial Day',
      date: new Date(2025, 4, 26),
      type: 'holiday',
      country: 'US',
      description: 'Memorial Day weekend sales',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'fathers_day',
      name: 'Father\'s Day',
      date: new Date(2025, 5, 15),
      type: 'festival',
      country: 'US',
      description: 'Father\'s Day special offers',
      isRecurring: true,
      duration: 7
    },
    {
      id: 'independence_day',
      name: 'Independence Day',
      date: new Date(2025, 6, 4),
      type: 'holiday',
      country: 'US',
      description: '4th of July celebrations',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'labor_day',
      name: 'Labor Day',
      date: new Date(2025, 8, 1),
      type: 'holiday',
      country: 'US',
      description: 'Labor Day weekend sales',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'columbus_day',
      name: 'Columbus Day',
      date: new Date(2025, 9, 13),
      type: 'holiday',
      country: 'US',
      description: 'Columbus Day sales',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'halloween',
      name: 'Halloween',
      date: new Date(2025, 9, 31),
      type: 'festival',
      country: 'US',
      description: 'Spooky Halloween campaigns',
      isRecurring: true,
      duration: 7
    },
    {
      id: 'veterans_day',
      name: 'Veterans Day',
      date: new Date(2025, 10, 11),
      type: 'holiday',
      country: 'US',
      description: 'Honor veterans with special offers',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'thanksgiving',
      name: 'Thanksgiving',
      date: new Date(2025, 10, 27),
      type: 'holiday',
      country: 'US',
      description: 'Thanksgiving gratitude campaigns',
      isRecurring: true,
      duration: 4
    },
    {
      id: 'black_friday',
      name: 'Black Friday',
      date: new Date(2025, 10, 28),
      type: 'festival',
      country: 'US',
      description: 'Black Friday mega sales',
      isRecurring: true,
      duration: 3
    },
    {
      id: 'cyber_monday',
      name: 'Cyber Monday',
      date: new Date(2025, 10, 30),
      type: 'festival',
      country: 'US',
      description: 'Cyber Monday online sales',
      isRecurring: true,
      duration: 1
    },
    {
      id: 'christmas',
      name: 'Christmas',
      date: new Date(2025, 11, 25),
      type: 'holiday',
      country: 'US',
      description: 'Christmas holiday campaigns',
      isRecurring: true,
      duration: 14
    },
    {
      id: 'new_year_eve',
      name: 'New Year\'s Eve',
      date: new Date(2025, 11, 31),
      type: 'festival',
      country: 'US',
      description: 'Ring in the new year',
      isRecurring: true,
      duration: 1
    }
  ];

  // =====================================================
  // EVENT MANAGEMENT
  // =====================================================

  // Get upcoming events (next 60 days)
  async getUpcomingEvents(organizationId: string, daysAhead: number = 60): Promise<CampaignEventAttributes[]> {
    try {
      const today = new Date();
      const futureDate = new Date();
      futureDate.setDate(today.getDate() + daysAhead);

      // Get calendar events
      const calendarEvents = this.getCalendarEventsInRange(today, futureDate);
      
      // Get custom events from database
      const customEvents = await CampaignEvent.findAll({
        where: {
          organizationId,
          isActive: true,
          startDate: {
            [Op.gte]: today,
            [Op.lte]: futureDate
          }
        },
        order: [['startDate', 'ASC']],
        include: [{
          model: CampaignTemplate,
          as: 'templates',
          where: { isActive: true },
          required: false
        }]
      });

      // Combine and format events
      const allEvents = [
        ...calendarEvents.map((event: any) => this.calendarEventToCampaignEvent(event, organizationId)),
        ...customEvents.map((event: any) => event.toJSON())
      ];

      // Sort by start date
      allEvents.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

      return allEvents;
    } catch (error) {
      console.error('Error getting upcoming events:', error);
      throw new Error('Failed to get upcoming events');
    }
  }

  // Get events by date range
  async getEventsByDateRange(organizationId: string, startDate: Date, endDate: Date): Promise<CampaignEventAttributes[]> {
    try {
      // Get calendar events in range
      const calendarEvents = this.getCalendarEventsInRange(startDate, endDate);
      
      // Get custom events from database
      const customEvents = await CampaignEvent.findAll({
        where: {
          organizationId,
          isActive: true,
          [Op.or]: [
            {
              startDate: {
                [Op.between]: [startDate, endDate]
              }
            },
            {
              endDate: {
                [Op.between]: [startDate, endDate]
              }
            },
            {
              startDate: { [Op.lte]: startDate },
              endDate: { [Op.gte]: endDate }
            }
          ]
        },
        order: [['startDate', 'ASC']],
        include: [{
          model: CampaignTemplate,
          as: 'templates',
          where: { isActive: true },
          required: false
        }]
      });

      // Combine and format events
      const allEvents = [
        ...calendarEvents.map((event: any) => this.calendarEventToCampaignEvent(event, organizationId)),
        ...customEvents.map((event: any) => event.toJSON())
      ];

      // Sort by start date
      allEvents.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

      return allEvents;
    } catch (error) {
      console.error('Error getting events by date range:', error);
      throw new Error('Failed to get events by date range');
    }
  }

  // Get today's events
  async getTodaysEvents(organizationId: string): Promise<CampaignEventAttributes[]> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      return await this.getEventsByDateRange(organizationId, today, tomorrow);
    } catch (error) {
      console.error('Error getting today\'s events:', error);
      throw new Error('Failed to get today\'s events');
    }
  }

  // =====================================================
  // TEMPLATE MANAGEMENT
  // =====================================================

  // Get templates for event
  async getEventTemplates(eventId: string, organizationId: string): Promise<CampaignTemplateAttributes[]> {
    try {
      const templates = await CampaignTemplate.findAll({
        where: {
          eventId,
          organizationId,
          isActive: true
        },
        order: [['templateType', 'ASC']]
      });

      return templates.map((template: any) => template.toJSON());
    } catch (error) {
      console.error('Error getting event templates:', error);
      throw new Error('Failed to get event templates');
    }
  }

  // Create default templates for event
  async createDefaultEventTemplates(eventId: string, organizationId: string, eventName: string): Promise<CampaignTemplateAttributes[]> {
    try {
      const defaultTemplates = this.getDefaultTemplatesForEvent(eventName);
      
      const createdTemplates = await Promise.all(
        defaultTemplates.map(templateData => 
          CampaignTemplate.create({
            organizationId,
            eventId,
            templateName: templateData.title,
            templateDescription: templateData.description,
            templateType: templateData.templateType,
            templateConfig: templateData.templateConfig,
            designConfig: templateData.designConfig,
            supportedChannels: ['sms', 'email', 'whatsapp'],
            isAdminTemplate: true
          })
        )
      );

      return createdTemplates.map(template => template.toJSON());
    } catch (error) {
      console.error('Error creating default event templates:', error);
      throw new Error('Failed to create default event templates');
    }
  }

  // =====================================================
  // CALENDAR EVENT HELPERS
  // =====================================================

  // Get calendar events in date range
  private getCalendarEventsInRange(startDate: Date, endDate: Date): CalendarEvent[] {
    const currentYear = startDate.getFullYear();
    
    return this.US_CALENDAR_EVENTS
      .map(event => {
        // Adjust date for current year
        const eventDate = new Date(event.date);
        eventDate.setFullYear(currentYear);
        
        return {
          ...event,
          date: eventDate
        };
      })
      .filter(event => {
        const eventStart = event.date;
        const eventEnd = new Date(eventStart);
        eventEnd.setDate(eventEnd.getDate() + event.duration);
        
        return (eventStart >= startDate && eventStart <= endDate) ||
               (eventEnd >= startDate && eventEnd <= endDate) ||
               (eventStart <= startDate && eventEnd >= endDate);
      });
  }

  // Convert calendar event to campaign event format
  private calendarEventToCampaignEvent(calendarEvent: CalendarEvent, organizationId: string): CampaignEventAttributes {
    const startDate = new Date(calendarEvent.date);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + calendarEvent.duration);

    return {
      id: calendarEvent.id,
      organizationId,
      eventName: calendarEvent.name,
      eventType: calendarEvent.type,
      description: calendarEvent.description,
      startDate,
      endDate,
      isActive: true,
      status: 'ACTIVE' as any,
      isRecurring: calendarEvent.isRecurring,
      isWhatsAppEnabled: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  // Get default templates for event
  private getDefaultTemplatesForEvent(eventName: string): FestivalTemplate[] {
    return [
      {
        templateId: `${eventName.toLowerCase().replace(/\s+/g, '_')}_no_discount`,
        templateType: 'no_discount',
        title: `${eventName} Special`,
        description: `Celebrate ${eventName} with us!`,
        templateConfig: {},
        designConfig: {
          themeColor: '#1f746a',
          textColor: '#ffffff',
          bannerText: `Happy ${eventName}!`
        }
      },
      {
        templateId: `${eventName.toLowerCase().replace(/\s+/g, '_')}_free_item`,
        templateType: 'free_item',
        title: `Free ${eventName} Gift`,
        description: `Get a free gift with your ${eventName} purchase!`,
        templateConfig: {
          itemName: `${eventName} Gift`,
          minimumPurchaseRequired: true,
          minimumPurchaseAmount: 25
        },
        designConfig: {
          themeColor: '#e74c3c',
          textColor: '#ffffff',
          bannerText: `Free ${eventName} Gift!`
        }
      },
      {
        templateId: `${eventName.toLowerCase().replace(/\s+/g, '_')}_discount_price`,
        templateType: 'discount_price',
        title: `$${eventName} Savings`,
        description: `Save $10 on your ${eventName} purchase!`,
        templateConfig: {
          discountAmount: 10,
          discountScope: 'entire_purchase'
        },
        designConfig: {
          themeColor: '#f39c12',
          textColor: '#ffffff',
          bannerText: `$10 Off ${eventName}!`
        }
      },
      {
        templateId: `${eventName.toLowerCase().replace(/\s+/g, '_')}_discount_percentage`,
        templateType: 'discount_percentage',
        title: `${eventName} % Off`,
        description: `Get 25% off your ${eventName} purchase!`,
        templateConfig: {
          discountPercentage: 25,
          percentageScope: 'entire_purchase'
        },
        designConfig: {
          themeColor: '#9b59b6',
          textColor: '#ffffff',
          bannerText: `25% Off ${eventName}!`
        }
      }
    ];
  }

  // =====================================================
  // EVENT ANALYTICS
  // =====================================================

  // Get event performance analytics
  async getEventPerformanceAnalytics(organizationId: string, dateRange?: { start: Date; end: Date }): Promise<any> {
    try {
      const events = await this.getEventsByDateRange(
        organizationId, 
        dateRange?.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        dateRange?.end || new Date()
      );

      const analytics = {
        totalEvents: events.length,
        eventsByType: {},
        averageTemplatesPerEvent: 0,
        topPerformingEvents: [],
        upcomingEvents: events.filter(event => new Date(event.startDate) > new Date()).length
      };

      // Calculate analytics
      events.forEach((event: any) => {
        (analytics.eventsByType as any)[event.eventType] = ((analytics.eventsByType as any)[event.eventType] || 0) + 1;
      });

      // Calculate average templates per event
      const totalTemplates = events.reduce((sum, event) => sum + ((event as any).templates?.length || 0), 0);
      analytics.averageTemplatesPerEvent = events.length > 0 ? totalTemplates / events.length : 0;

      return analytics;
    } catch (error) {
      console.error('Error getting event performance analytics:', error);
      throw new Error('Failed to get event performance analytics');
    }
  }

  // =====================================================
  // EVENT CLEANUP
  // =====================================================

  // Remove expired events
  async removeExpiredEvents(organizationId: string): Promise<number> {
    try {
      const today = new Date();
      
      const expiredEvents = await CampaignEvent.findAll({
        where: {
          organizationId,
          isActive: true,
          endDate: {
            [Op.lt]: today
          }
        }
      });

      let removedCount = 0;
      
      for (const event of expiredEvents) {
        // Deactivate event
        await event.update({ isActive: false });
        
        // Deactivate associated templates
        await CampaignTemplate.update(
          { isActive: false },
          { where: { eventId: event.id } }
        );
        
        removedCount++;
      }

      console.log(`Removed ${removedCount} expired events for organization ${organizationId}`);
      return removedCount;
    } catch (error) {
      console.error('Error removing expired events:', error);
      throw new Error('Failed to remove expired events');
    }
  }

  // =====================================================
  // EVENT SEARCH
  // =====================================================

  // Search events
  async searchEvents(organizationId: string, query: string): Promise<CampaignEventAttributes[]> {
    try {
      const events = await CampaignEvent.findAll({
        where: {
          organizationId,
          isActive: true,
          [Op.or]: [
            { eventName: { [Op.iLike]: `%${query}%` } },
            { eventDescription: { [Op.iLike]: `%${query}%` } }
          ]
        },
        order: [['startDate', 'ASC']],
        include: [{
          model: CampaignTemplate,
          as: 'templates',
          where: { isActive: true },
          required: false
        }]
      });

      return events.map((event: any) => event.toJSON());
    } catch (error) {
      console.error('Error searching events:', error);
      throw new Error('Failed to search events');
    }
  }
}

export default new FestivalEventService();
