/**
 * Real-Time Data Service
 * Handles all real-time data operations and database storage
 */

import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../config/database';
import { Campaign } from '../models/Campaign';
import { Customer } from '../models/Customer';
import UserCredits from '../models/UserCredits';
import { initCreditTransaction } from '../models/CreditTransaction';
import { WhatsAppMessage } from '../models/WhatsAppMessage';
import { Membership } from '../models/Membership';
import { CampaignAnalytics } from '../models/CampaignAnalytics';
import { CampaignPerformance } from '../models/CampaignPerformance';

export interface RealTimeDataOptions {
  organizationId: string;
  userId?: string;
  includeDeleted?: boolean;
  limit?: number;
  offset?: number;
}

export interface AnalyticsData {
  totalCampaigns: number;
  activeCampaigns: number;
  totalCustomers: number;
  activeCustomers: number;
  totalCredits: number;
  creditsUsed: number;
  totalRevenue: number;
  conversionRate: number;
  averageOrderValue: number;
  lastUpdated: Date;
}

export interface CampaignMetrics {
  campaignId: string;
  reach: number;
  clicks: number;
  conversions: number;
  revenue: number;
  ctr: number;
  conversionRate: number;
  lastUpdated: Date;
}

export interface CustomerMetrics {
  customerId: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: Date;
  averageOrderValue: number;
  loyaltyTier: string;
  lastUpdated: Date;
}

export class RealTimeDataService {
  
  // =====================================================
  // CAMPAIGN DATA MANAGEMENT
  // =====================================================

  /**
   * Get real-time campaign data
   */
  async getCampaigns(options: RealTimeDataOptions): Promise<any[]> {
    try {
      const { organizationId, userId, limit = 50, offset = 0 } = options;

      // Use raw SQL query for better compatibility
      const query = `
        SELECT 
          id,
          organization_id as "organizationId",
          user_id as "userId",
          name,
          description,
          channels,
          reward,
          titles,
          terms,
          creative,
          messaging,
          status,
          performance,
          campaign_id as "campaignId",
          campaign_name as "campaignName",
          campaign_title as "campaignTitle",
          campaign_description as "campaignDescription",
          campaign_link as "campaignLink",
          created_at as "createdAt",
          updated_at as "updatedAt"
        FROM campaigns 
        WHERE organization_id = $1
        ${userId ? 'AND user_id = $2' : ''}
        ORDER BY created_at DESC
        LIMIT $${userId ? '3' : '2'} OFFSET $${userId ? '4' : '3'}
      `;

      const params = userId ? [organizationId, userId, limit, offset] : [organizationId, limit, offset];
      const result = await sequelize.query(query, {
        replacements: params,
        type: QueryTypes.SELECT
      });

      return result.map((campaign: any) => ({
        id: campaign.id,
        campaignId: campaign.campaignId,
        name: campaign.name || campaign.campaignName,
        title: campaign.campaignTitle,
        description: campaign.description || campaign.campaignDescription,
        status: campaign.status,
        rewardType: campaign.reward?.type,
        channels: campaign.channels,
        reach: campaign.performance?.reach || 0,
        clicks: campaign.performance?.clicks || 0,
        conversions: campaign.performance?.conversions || 0,
        revenue: campaign.performance?.revenue || 0,
        ctr: campaign.performance?.ctr || 0,
        conversionRate: campaign.performance?.conversionRate || 0,
        createdAt: campaign.createdAt,
        updatedAt: campaign.updatedAt
      }));
    } catch (error) {
      console.error('Error getting real-time campaigns:', error);
      throw new Error('Failed to get campaign data');
    }
  }

  /**
   * Update campaign metrics in real-time
   */
  async updateCampaignMetrics(campaignId: string, metrics: Partial<CampaignMetrics>): Promise<void> {
    try {
      const campaign = await Campaign.findByPk(campaignId);
      if (!campaign) {
        throw new Error('Campaign not found');
      }

      // Update campaign analytics
      const analytics = await CampaignAnalytics.findOne({
        where: { campaignId }
      });

      if (analytics) {
        await analytics.update({
          reach: metrics.reach || analytics.reach,
          clicks: metrics.clicks || analytics.clicks,
          conversions: metrics.conversions || analytics.conversions,
          revenue: metrics.revenue || analytics.revenue,
          ctr: metrics.ctr || analytics.ctr,
          conversionRate: metrics.conversionRate || analytics.conversionRate,
          lastUpdated: new Date()
        });
      } else {
        await CampaignAnalytics.create({
          campaignId,
          organizationId: campaign.organizationId,
          reach: metrics.reach || 0,
          clicks: metrics.clicks || 0,
          conversions: metrics.conversions || 0,
          revenue: metrics.revenue || 0,
          ctr: metrics.ctr || 0,
          conversionRate: metrics.conversionRate || 0,
          lastUpdated: new Date()
        });
      }

      // Update campaign performance
      const performance = await CampaignPerformance.findOne({
        where: { campaignId }
      });

      if (performance) {
        await performance.update({
          reach: metrics.reach || performance.reach,
          clicks: metrics.clicks || performance.clicks,
          conversions: metrics.conversions || performance.conversions,
          revenue: metrics.revenue || performance.revenue,
          lastUpdated: new Date()
        });
      } else {
        await CampaignPerformance.create({
          campaignId,
          organizationId: campaign.organizationId,
          reach: metrics.reach || 0,
          clicks: metrics.clicks || 0,
          conversions: metrics.conversions || 0,
          revenue: metrics.revenue || 0,
          lastUpdated: new Date()
        });
      }

      // Update campaign's performance field
      if (campaign && campaign.update) {
        await campaign.update({
          performance: {
            reach: metrics.reach || campaign.performance?.reach || 0,
            clicks: metrics.clicks || campaign.performance?.clicks || 0,
            conversions: metrics.conversions || campaign.performance?.conversions || 0,
            revenue: metrics.revenue || campaign.performance?.revenue || 0
          }
        });
      }

    } catch (error) {
      console.error('Error updating campaign metrics:', error);
      throw new Error('Failed to update campaign metrics');
    }
  }

  // =====================================================
  // CUSTOMER DATA MANAGEMENT
  // =====================================================

  /**
   * Get real-time customer data
   */
  async getCustomers(options: RealTimeDataOptions): Promise<any[]> {
    try {
      const { organizationId, limit = 100, offset = 0 } = options;

      // Use raw SQL query for better compatibility
      const query = `
        SELECT 
          id,
          organization_id as "organizationId",
          first_name as "firstName",
          last_name as "lastName",
          email,
          phone,
          tier,
          total_orders as "totalOrders",
          total_spent as "totalSpent",
          average_order_value as "averageOrderValue",
          last_order_date as "lastOrderDate",
          status,
          metadata,
          created_at as "createdAt",
          updated_at as "updatedAt"
        FROM customers 
        WHERE organization_id = $1
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3
      `;

      const result = await sequelize.query(query, {
        replacements: [organizationId, limit, offset],
        type: QueryTypes.SELECT
      });

      return result.map((customer: any) => ({
        id: customer.id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        phone: customer.phone,
        tier: customer.tier || 'bronze',
        totalOrders: customer.totalOrders || 0,
        totalSpent: customer.totalSpent || 0,
        lastOrderDate: customer.lastOrderDate,
        averageOrderValue: customer.averageOrderValue || 0,
        status: customer.status || 'active',
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt
      }));
    } catch (error) {
      console.error('Error getting real-time customers:', error);
      throw new Error('Failed to get customer data');
    }
  }

  /**
   * Update customer metrics in real-time
   */
  async updateCustomerMetrics(customerId: string, metrics: Partial<CustomerMetrics>): Promise<void> {
    try {
      const customer = await Customer.findByPk(customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      await customer.update({
        totalOrders: metrics.totalOrders || customer.totalOrders || 0,
        totalSpent: metrics.totalSpent || customer.totalSpent || 0,
        lastOrderDate: metrics.lastOrderDate || customer.lastOrderDate,
        averageOrderValue: metrics.averageOrderValue || customer.averageOrderValue || 0,
        tier: (metrics.loyaltyTier as 'bronze' | 'silver' | 'gold' | 'platinum') || customer.tier || 'bronze',
        updatedAt: new Date()
      });

    } catch (error) {
      console.error('Error updating customer metrics:', error);
      throw new Error('Failed to update customer metrics');
    }
  }

  // =====================================================
  // ANALYTICS DATA MANAGEMENT
  // =====================================================

  /**
   * Get real-time analytics data
   */
  async getAnalytics(options: RealTimeDataOptions): Promise<AnalyticsData> {
    try {
      const organizationId = options.organizationId;

      // Get campaign analytics using raw SQL
      const campaignStatsQuery = `
        SELECT 
          status,
          COUNT(*) as total_campaigns,
          COALESCE(SUM((performance->>'reach')::INTEGER), 0) as total_reach,
          COALESCE(SUM((performance->>'clicks')::INTEGER), 0) as total_clicks,
          COALESCE(SUM((performance->>'conversions')::INTEGER), 0) as total_conversions,
          COALESCE(SUM((performance->>'revenue')::DECIMAL), 0) as total_revenue
        FROM campaigns 
        WHERE organization_id = $1
        GROUP BY status
      `;

      const campaignStats = await sequelize.query(campaignStatsQuery, {
        replacements: [organizationId],
        type: QueryTypes.SELECT
      });

      // Get customer analytics using raw SQL
      const customerStatsQuery = `
        SELECT 
          COUNT(*) as total_customers,
          COALESCE(SUM(total_orders), 0) as total_orders,
          COALESCE(SUM(total_spent), 0) as total_spent,
          COALESCE(AVG(average_order_value), 0) as average_order_value
        FROM customers 
        WHERE organization_id = $1
      `;

      const customerStats = await sequelize.query(customerStatsQuery, {
        replacements: [organizationId],
        type: QueryTypes.SELECT
      });

      // Get credit analytics using raw SQL
      const creditStatsQuery = `
        SELECT 
          COALESCE(SUM(sms_credits), 0) as total_sms_credits,
          COALESCE(SUM(email_credits), 0) as total_email_credits,
          COALESCE(SUM(whatsapp_credits), 0) as total_whatsapp_credits,
          COALESCE(SUM(total_credits_used), 0) as total_credits_used
        FROM user_credits 
        WHERE organization_id = $1
      `;

      const creditStats = await sequelize.query(creditStatsQuery, {
        replacements: [organizationId],
        type: QueryTypes.SELECT
      });

      // Calculate analytics
      const analytics: AnalyticsData = {
        totalCampaigns: campaignStats.reduce((sum: number, stat: any) => sum + parseInt(stat.total_campaigns), 0),
        activeCampaigns: campaignStats.filter((stat: any) => stat.status === 'live').reduce((sum: number, stat: any) => sum + parseInt(stat.total_campaigns), 0),
        totalCustomers: (customerStats[0] as any)?.total_customers || 0,
        activeCustomers: customerStats.filter((stat: any) => stat.status === 'active').length,
        totalCredits: ((creditStats[0] as any)?.total_sms_credits || 0) + ((creditStats[0] as any)?.total_email_credits || 0) + ((creditStats[0] as any)?.total_whatsapp_credits || 0),
        creditsUsed: (creditStats[0] as any)?.total_credits_used || 0,
        totalRevenue: campaignStats.reduce((sum: number, stat: any) => sum + (parseFloat(stat.total_revenue) || 0), 0),
        conversionRate: 0, // Will be calculated
        averageOrderValue: parseFloat((customerStats[0] as any)?.average_order_value) || 0,
        lastUpdated: new Date()
      };

      // Calculate conversion rate
      const totalReach = campaignStats.reduce((sum: number, stat: any) => sum + (parseFloat(stat.total_reach) || 0), 0);
      const totalConversions = campaignStats.reduce((sum: number, stat: any) => sum + (parseFloat(stat.total_conversions) || 0), 0);
      analytics.conversionRate = totalReach > 0 ? (totalConversions / totalReach) * 100 : 0;

      return analytics;
    } catch (error) {
      console.error('Error getting real-time analytics:', error);
      throw new Error('Failed to get analytics data');
    }
  }

  // =====================================================
  // WHATSAPP CHAT DATA MANAGEMENT
  // =====================================================

  /**
   * Get real-time WhatsApp chat data
   */
  async getWhatsAppChats(options: RealTimeDataOptions): Promise<any[]> {
    try {
      const { organizationId, limit = 50, offset = 0 } = options;

      // Use raw SQL query for better compatibility
      const query = `
        SELECT 
          wm.customer_id as "customerId",
          c.first_name as "firstName",
          c.last_name as "lastName",
          c.email,
          COUNT(wm.id) as "messageCount",
          MAX(wm.timestamp) as "lastMessageAt",
          MIN(wm.timestamp) as "firstMessageAt",
          COUNT(CASE WHEN wm.status = 'read' THEN 1 END) as "readMessages",
          COUNT(CASE WHEN wm.status = 'delivered' THEN 1 END) as "deliveredMessages"
        FROM whatsapp_messages wm
        LEFT JOIN customers c ON wm.customer_id = c.id
        WHERE wm.organization_id = $1
        GROUP BY wm.customer_id, c.first_name, c.last_name, c.email
        ORDER BY MAX(wm.timestamp) DESC
        LIMIT $2 OFFSET $3
      `;

      const result = await sequelize.query(query, {
        replacements: [organizationId, limit, offset],
        type: QueryTypes.SELECT
      });

      return result.map((chat: any) => ({
        customerId: chat.customerId,
        customerName: `${chat.firstName || ''} ${chat.lastName || ''}`.trim() || 'Unknown Customer',
        customerEmail: chat.email,
        messageCount: parseInt(chat.messageCount),
        lastMessageAt: chat.lastMessageAt,
        firstMessageAt: chat.firstMessageAt,
        readMessages: parseInt(chat.readMessages),
        deliveredMessages: parseInt(chat.deliveredMessages),
        status: 'active' // Default status
      }));
    } catch (error) {
      console.error('Error getting real-time WhatsApp chats:', error);
      throw new Error('Failed to get WhatsApp chat data');
    }
  }

  // =====================================================
  // MEMBERSHIP DATA MANAGEMENT
  // =====================================================

  /**
   * Get real-time membership data
   */
  async getMemberships(options: RealTimeDataOptions): Promise<any[]> {
    try {
      const { organizationId, limit = 100, offset = 0 } = options;

      // Use raw SQL query for better compatibility
      const query = `
        SELECT 
          m.id,
          m.organization_id as "organizationId",
          m.customer_id as "customerId",
          c.first_name as "firstName",
          c.last_name as "lastName",
          c.email,
          m.tier,
          m.status,
          m.total_spent as "totalSpent",
          m.total_orders as "totalOrders",
          m.average_order_value as "averageOrderValue",
          m.benefits,
          m.points,
          m.joined_date as "joinedDate",
          m.last_order_date as "lastOrderDate",
          m.created_at as "createdAt",
          m.updated_at as "updatedAt"
        FROM memberships m
        LEFT JOIN customers c ON m.customer_id = c.id
        WHERE m.organization_id = $1
        ORDER BY m.created_at DESC
        LIMIT $2 OFFSET $3
      `;

      const result = await sequelize.query(query, {
        replacements: [organizationId, limit, offset],
        type: QueryTypes.SELECT
      });

      return result.map((membership: any) => ({
        id: membership.id,
        customerId: membership.customerId,
        customerName: `${membership.firstName || ''} ${membership.lastName || ''}`.trim() || 'Unknown Customer',
        customerEmail: membership.email,
        tier: membership.tier,
        status: membership.status,
        totalSpent: membership.totalSpent || 0,
        totalOrders: membership.totalOrders || 0,
        averageOrderValue: membership.averageOrderValue || 0,
        benefits: membership.benefits || [],
        points: membership.points || 0,
        joinedDate: membership.joinedDate,
        lastOrderDate: membership.lastOrderDate,
        createdAt: membership.createdAt,
        updatedAt: membership.updatedAt
      }));
    } catch (error) {
      console.error('Error getting real-time memberships:', error);
      throw new Error('Failed to get membership data');
    }
  }

  // =====================================================
  // REAL-TIME DATA SYNCHRONIZATION
  // =====================================================

  /**
   * Sync all real-time data
   */
  async syncAllData(options: RealTimeDataOptions): Promise<any> {
    try {
      const [campaigns, customers, analytics, whatsappChats, memberships] = await Promise.all([
        this.getCampaigns(options),
        this.getCustomers(options),
        this.getAnalytics(options),
        this.getWhatsAppChats(options),
        this.getMemberships(options)
      ]);

      return {
        campaigns,
        customers,
        analytics,
        whatsappChats,
        memberships,
        lastSynced: new Date(),
        totalRecords: campaigns.length + customers.length + whatsappChats.length + memberships.length
      };
    } catch (error) {
      console.error('Error syncing real-time data:', error);
      throw new Error('Failed to sync real-time data');
    }
  }

  /**
   * Update data in real-time when events occur
   */
  async handleRealTimeEvent(eventType: string, data: any): Promise<void> {
    try {
      switch (eventType) {
        case 'campaign_created':
          await this.updateCampaignMetrics(data.campaignId, {
            reach: 0,
            clicks: 0,
            conversions: 0,
            revenue: 0,
            lastUpdated: new Date()
          });
          break;

        case 'campaign_clicked':
          await this.updateCampaignMetrics(data.campaignId, {
            clicks: data.clicks,
            lastUpdated: new Date()
          });
          break;

        case 'campaign_converted':
          await this.updateCampaignMetrics(data.campaignId, {
            conversions: data.conversions,
            revenue: data.revenue,
            lastUpdated: new Date()
          });
          break;

        case 'customer_order':
          await this.updateCustomerMetrics(data.customerId, {
            totalOrders: data.totalOrders,
            totalSpent: data.totalSpent,
            lastOrderDate: new Date(),
            averageOrderValue: data.averageOrderValue,
            lastUpdated: new Date()
          });
          break;

        case 'whatsapp_message':
          // WhatsApp message handling is done in WhatsAppMessage model
          break;

        default:
          console.log(`Unhandled real-time event: ${eventType}`);
      }
    } catch (error) {
      console.error('Error handling real-time event:', error);
      throw new Error('Failed to handle real-time event');
    }
  }
}

export default new RealTimeDataService();
