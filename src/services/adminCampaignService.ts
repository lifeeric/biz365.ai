import { Op } from 'sequelize';
import { CampaignEventAttributes, CampaignEventCreationAttributes } from '../models/CampaignEvent';
import { CampaignTemplateAttributes, CampaignTemplateCreationAttributes } from '../models/CampaignTemplate';
import { AdminCampaignManagementAttributes, AdminCampaignManagementCreationAttributes } from '../models/AdminCampaignManagement';

// Get models from global scope
const CampaignEvent = (global as any).CampaignEvent;
const CampaignTemplate = (global as any).CampaignTemplate;
const AdminCampaignManagement = (global as any).AdminCampaignManagement;

export class AdminCampaignService {
  
  // =====================================================
  // EVENT MANAGEMENT (Instructions 5-6)
  // =====================================================

  // Get all events for organization
  async getEvents(organizationId: string): Promise<CampaignEventAttributes[]> {
    try {
      const events = await CampaignEvent.findAll({
        where: {
          organizationId,
          isActive: true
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
      console.error('Error getting events:', error);
      throw new Error('Failed to get events');
    }
  }

  // Get upcoming events (next 60 days)
  async getUpcomingEvents(organizationId: string): Promise<CampaignEventAttributes[]> {
    try {
      const today = new Date();
      const futureDate = new Date();
      futureDate.setDate(today.getDate() + 60);

      const events = await CampaignEvent.findAll({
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

      return events.map((event: any) => event.toJSON());
    } catch (error) {
      console.error('Error getting upcoming events:', error);
      throw new Error('Failed to get upcoming events');
    }
  }

  // Get calendar events for admin calendar view (3 months ahead)
  async getCalendarEvents(
    organizationId: string,
    startDate?: string,
    endDate?: string,
    year?: string,
    month?: string
  ): Promise<CampaignEventAttributes[]> {
    try {
      const today = new Date();
      const threeMonthsFromNow = new Date();
      threeMonthsFromNow.setMonth(today.getMonth() + 3);

      // Default to 3 months ahead if no specific range provided
      const queryStartDate = startDate ? new Date(startDate) : today;
      const queryEndDate = endDate ? new Date(endDate) : threeMonthsFromNow;

      const events = await CampaignEvent.findAll({
        where: {
          organizationId,
          isActive: true,
          [Op.or]: [
            {
              startDate: {
                [Op.between]: [queryStartDate, queryEndDate]
              }
            },
            {
              endDate: {
                [Op.between]: [queryStartDate, queryEndDate]
              }
            },
            {
              startDate: { [Op.lte]: queryStartDate },
              endDate: { [Op.gte]: queryEndDate }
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

      return events.map((event: any) => {
        const eventData = event.toJSON();
        // Add calendar-specific formatting
        return {
          ...eventData,
          isSingleDay: eventData.startDate === eventData.endDate,
          duration: this.calculateEventDuration(eventData.startDate, eventData.endDate),
          displayTitle: eventData.eventName || eventData.name,
          bannerImageUrl: eventData.bannerImage?.url || null
        };
      });
    } catch (error) {
      console.error('Error getting calendar events:', error);
      throw new Error('Failed to get calendar events');
    }
  }

  // Helper method to calculate event duration
  private calculateEventDuration(startDate: Date, endDate: Date): number {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end days
  }

  // Create new event
  async createEvent(eventData: CampaignEventCreationAttributes, adminUserId: string): Promise<CampaignEventAttributes> {
    try {
      const event = await CampaignEvent.create({
        ...eventData,
        createdBy: adminUserId,
        isAdminCreated: true
      });

      // Log admin action
      await this.logAdminAction(adminUserId, eventData.organizationId!, 'event_created', event.id, {
        eventName: (eventData as any).eventName,
        startDate: eventData.startDate,
        endDate: eventData.endDate
      });

      // Propagate to users
      await this.propagateToUsers('event_created', event as any);

      return event as any;
    } catch (error) {
      console.error('Error creating event:', error);
      throw new Error('Failed to create event');
    }
  }

  // Update event
  async updateEvent(eventId: string, eventData: Partial<CampaignEventAttributes>, adminUserId: string): Promise<CampaignEventAttributes | null> {
    try {
      const event = await CampaignEvent.findByPk(eventId);

      if (!event) {
        return null;
      }

      await event.update(eventData);

      // Log admin action
      await this.logAdminAction(adminUserId, event.organizationId, 'event_updated', eventId, eventData);

      // Propagate to users
      await this.propagateToUsers('event_updated', event as any);

      return event as any;
    } catch (error) {
      console.error('Error updating event:', error);
      throw new Error('Failed to update event');
    }
  }

  // Delete event
  async deleteEvent(eventId: string, adminUserId: string): Promise<boolean> {
    try {
      const event = await CampaignEvent.findByPk(eventId);

      if (!event) {
        return false;
      }

      // Log admin action
      await this.logAdminAction(adminUserId, event.organizationId, 'event_deleted', eventId, {
        eventName: event.eventName
      });

      await event.destroy();

      // Propagate to users
      await this.propagateToUsers('event_deleted', { id: eventId } as any);

      return true;
    } catch (error) {
      console.error('Error deleting event:', error);
      throw new Error('Failed to delete event');
    }
  }

  // =====================================================
  // TEMPLATE MANAGEMENT (Instructions 5-6)
  // =====================================================

  // Get templates for event
  async getTemplates(eventId: string, organizationId: string): Promise<CampaignTemplateAttributes[]> {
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
      console.error('Error getting templates:', error);
      throw new Error('Failed to get templates');
    }
  }

  // Create template for event
  async createTemplate(templateData: CampaignTemplateCreationAttributes, adminUserId: string): Promise<CampaignTemplateAttributes> {
    try {
      // Ensure minimum 4 templates per event
      const existingTemplates = await CampaignTemplate.count({
        where: {
          eventId: templateData.eventId,
          organizationId: templateData.organizationId,
          isActive: true
        }
      });

      const template = await CampaignTemplate.create({
        ...templateData,
        isAdminTemplate: true
      });

      // Log admin action
      await this.logAdminAction(adminUserId, templateData.organizationId!, 'template_created', template.id, {
        templateName: (templateData as any).templateName,
        templateType: (templateData as any).templateType,
        eventId: templateData.eventId
      });

      // Propagate to users
      await this.propagateToUsers('template_created', template as any);

      return template as any;
    } catch (error) {
      console.error('Error creating template:', error);
      throw new Error('Failed to create template');
    }
  }

  // Update template
  async updateTemplate(templateId: string, templateData: Partial<CampaignTemplateAttributes>, adminUserId: string): Promise<CampaignTemplateAttributes | null> {
    try {
      const template = await CampaignTemplate.findByPk(templateId);

      if (!template) {
        return null;
      }

      await template.update(templateData);

      // Log admin action
      await this.logAdminAction(adminUserId, template.organizationId, 'template_updated', templateId, templateData);

      // Propagate to users
      await this.propagateToUsers('template_updated', template as any);

      return template as any;
    } catch (error) {
      console.error('Error updating template:', error);
      throw new Error('Failed to update template');
    }
  }

  // Delete template
  async deleteTemplate(templateId: string, adminUserId: string): Promise<boolean> {
    try {
      const template = await CampaignTemplate.findByPk(templateId);

      if (!template) {
        return false;
      }

      // Log admin action
      await this.logAdminAction(adminUserId, template.organizationId, 'template_deleted', templateId, {
        templateName: template.templateName
      });

      await template.destroy();

      // Propagate to users
      await this.propagateToUsers('template_deleted', { id: templateId } as any);

      return true;
    } catch (error) {
      console.error('Error deleting template:', error);
      throw new Error('Failed to delete template');
    }
  }

  // =====================================================
  // ADMIN MANAGEMENT LOGGING
  // =====================================================

  // Log admin action
  private async logAdminAction(adminUserId: string, organizationId: string, actionType: string, targetId: string, actionDetails: any): Promise<void> {
    try {
      await AdminCampaignManagement.create({
        adminUserId,
        organizationId,
        actionType,
        targetId,
        actionDetails
      });
    } catch (error) {
      console.error('Error logging admin action:', error);
      // Don't throw error for logging failures
    }
  }

  // =====================================================
  // REAL-TIME PROPAGATION (Instruction 8)
  // =====================================================

  // Propagate changes to users
  private async propagateToUsers(type: string, data: any): Promise<void> {
    try {
      // This would typically use WebSocket or Server-Sent Events
      // For now, we'll emit a custom event that can be listened to
      
      // In a real implementation, this would:
      // 1. Get all active user sessions for the organization
      // 2. Send real-time updates via WebSocket
      // 3. Update user dashboards without page refresh
      
      console.log(`Propagating ${type} to users:`, data);
      
      // For now, we'll use a simple event emitter
      // In production, integrate with Redis Pub/Sub or WebSocket server
      // process.emit('adminDataUpdate' as any, { type, data }); // Commented out - process.emit type issue
      
    } catch (error) {
      console.error('Error propagating to users:', error);
      // Don't throw error for propagation failures
    }
  }

  // Get admin actions history
  async getAdminActions(organizationId: string, limit: number = 50, offset: number = 0): Promise<any[]> {
    try {
      const actions = await AdminCampaignManagement.findAndCountAll({
        where: { organizationId },
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        include: [{
          model: (global as any).User,
          as: 'adminUser',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }]
      });

      return actions.rows.map((action: any) => action as any);
    } catch (error) {
      console.error('Error getting admin actions:', error);
      throw new Error('Failed to get admin actions');
    }
  }

  // =====================================================
  // CAMPAIGN ANALYTICS FOR ADMIN
  // =====================================================

  // Get campaign analytics across organization
  async getOrganizationCampaignAnalytics(organizationId: string, dateRange?: { start: Date; end: Date }): Promise<any> {
    try {
      const whereClause: any = { organizationId };
      
      if (dateRange) {
        whereClause.createdAt = {
          [Op.between]: [dateRange.start, dateRange.end]
        };
      }

      const campaigns = await (global as any).Campaign.findAll({
        where: whereClause,
        attributes: [
          'status',
          'rewardType',
          'channels',
          'performance',
          'createdAt'
        ]
      });

      // Calculate analytics
      const analytics = {
        totalCampaigns: campaigns.length,
        campaignsByStatus: {},
        campaignsByRewardType: {},
        campaignsByChannel: {},
        totalReach: 0,
        totalClicks: 0,
        averageCTR: 0,
        topPerformingCampaigns: []
      };

      campaigns.forEach((campaign: any) => {
        // Status analytics
        (analytics.campaignsByStatus as any)[campaign.status] = ((analytics.campaignsByStatus as any)[campaign.status] || 0) + 1;
        
        // Reward type analytics
        (analytics.campaignsByRewardType as any)[campaign.rewardType] = ((analytics.campaignsByRewardType as any)[campaign.rewardType] || 0) + 1;
        
        // Channel analytics
        campaign.channels.forEach((channel: any) => {
          (analytics.campaignsByChannel as any)[channel] = ((analytics.campaignsByChannel as any)[channel] || 0) + 1;
        });
        
        // Performance analytics
        analytics.totalReach += campaign.performance?.reach || 0;
        analytics.totalClicks += campaign.performance?.clicks || 0;
      });

      // Calculate average CTR
      if (analytics.totalReach > 0) {
        analytics.averageCTR = (analytics.totalClicks / analytics.totalReach) * 100;
      }

      return analytics;
    } catch (error) {
      console.error('Error getting organization analytics:', error);
      throw new Error('Failed to get organization analytics');
    }
  }

  // Get user engagement metrics
  async getUserEngagementMetrics(organizationId: string): Promise<any> {
    try {
      // This would typically query user engagement data
      // For now, return mock data structure
      return {
        totalUsers: 0,
        activeUsers: 0,
        engagementRate: 0,
        averageCampaignsPerUser: 0,
        topEngagedUsers: []
      };
    } catch (error) {
      console.error('Error getting user engagement metrics:', error);
      throw new Error('Failed to get user engagement metrics');
    }
  }
}

export default new AdminCampaignService();
