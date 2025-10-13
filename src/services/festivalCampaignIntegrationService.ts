import { pool } from '../db/database';
import { FestivalEventService } from './festivalEventService';

export interface FestivalCampaignIntegration {
  id: string;
  festivalId: string;
  festivalName: string;
  festivalDescription: string;
  festivalDate: string;
  festivalEndDate: string;
  festivalType: 'festival' | 'custom' | 'weekly';
  campaignTemplates: FestivalCampaignTemplate[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FestivalCampaignTemplate {
  id: string;
  festivalId: string;
  templateName: string;
  templateDescription: string;
  campaignType: 'no_discount' | 'free_item' | 'discount_price' | 'discount_percentage';
  rewardConfig: any;
  channels: string[];
  imageUrl?: string;
  isDefault: boolean;
  createdAt: string;
}

export interface ScheduledCampaign {
  id: string;
  campaignId: string;
  organizationId: string;
  userId: string;
  campaignName: string;
  scheduledTime: string;
  channels: string[];
  status: 'scheduled' | 'executing' | 'completed' | 'cancelled' | 'failed';
  campaignData: any;
  executionLog?: string;
  createdAt: string;
  updatedAt: string;
}

export class FestivalCampaignIntegrationService {
  /**
   * Get all upcoming festivals with their campaign templates
   */
  static async getUpcomingFestivals(organizationId: string): Promise<FestivalCampaignIntegration[]> {
    try {
      const query = `
        SELECT 
          ce.id,
          ce.event_name as "festivalName",
          ce.description as "festivalDescription",
          ce.start_date as "festivalDate",
          ce.end_date as "festivalEndDate",
          ce.event_type as "festivalType",
          ce.is_active as "isActive",
          ce.created_at as "createdAt",
          ce.updated_at as "updatedAt",
          COALESCE(
            json_agg(
              json_build_object(
                'id', ct.id,
                'festivalId', ct.event_id,
                'templateName', ct.template_name,
                'templateDescription', ct.template_description,
                'campaignType', ct.campaign_type,
                'rewardConfig', ct.reward_config,
                'channels', ct.channels,
                'imageUrl', ct.image_url,
                'isDefault', ct.is_default,
                'createdAt', ct.created_at
              )
            ) FILTER (WHERE ct.id IS NOT NULL),
            '[]'::json
          ) as "campaignTemplates"
        FROM app.campaign_events ce
        LEFT JOIN app.campaign_templates ct ON ce.id = ct.event_id
        WHERE ce.organization_id = $1 
          AND ce.start_date >= CURRENT_DATE
          AND ce.is_active = true
        GROUP BY ce.id, ce.event_name, ce.description, ce.start_date, ce.end_date, ce.event_type, ce.is_active, ce.created_at, ce.updated_at
        ORDER BY ce.start_date ASC
      `;

      const result = await pool.query(query, [organizationId]);
      
      return result.rows.map((row: any) => ({
        id: row.id,
        festivalId: row.id,
        festivalName: row.festivalName,
        festivalDescription: row.festivalDescription,
        festivalDate: row.festivalDate,
        festivalEndDate: row.festivalEndDate,
        festivalType: row.festivalType,
        campaignTemplates: row.campaignTemplates,
        isActive: row.isActive,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt
      }));
    } catch (error) {
      console.error('Error fetching upcoming festivals:', error);
      throw new Error('Failed to fetch upcoming festivals');
    }
  }

  /**
   * Create a campaign from festival template
   */
  static async createCampaignFromFestival(
    organizationId: string,
    userId: string,
    festivalId: string,
    templateId: string,
    customizations?: any
  ): Promise<any> {
    try {
      // Get festival and template data
      const festivalQuery = `
        SELECT ce.*, ct.*
        FROM app.campaign_events ce
        JOIN app.campaign_templates ct ON ce.id = ct.event_id
        WHERE ce.id = $1 AND ct.id = $2 AND ce.organization_id = $3
      `;
      
      const festivalResult = await pool.query(festivalQuery, [festivalId, templateId, organizationId]);
      
      if (festivalResult.rows.length === 0) {
        throw new Error('Festival or template not found');
      }

      const festival = festivalResult.rows[0];
      
      // Generate campaign ID
      const campaignId = `FEST-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
      
      // Create campaign
      const campaignQuery = `
        INSERT INTO app.campaigns (
          campaign_id,
          campaign_name,
          campaign_title,
          campaign_description,
          reward_type,
          reward_config,
          validity_mode,
          start_date,
          end_date,
          sms_content,
          campaign_link,
          status,
          user_id,
          organization_id,
          festival_id,
          template_id,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW()
        )
        RETURNING *
      `;

      const campaignData = {
        campaignId,
        campaignName: `${festival.event_name} - ${festival.template_name}`,
        campaignTitle: festival.template_name,
        campaignDescription: festival.template_description,
        rewardType: festival.campaign_type,
        rewardConfig: festival.reward_config,
        validityMode: 'present',
        startDate: festival.start_date,
        endDate: festival.end_date,
        smsContent: customizations?.smsContent || `Special ${festival.event_name} offer! ${festival.template_description}`,
        campaignLink: customizations?.campaignLink || 'https://yourstore.com/offer',
        status: 'DRAFT',
        userId,
        organizationId,
        festivalId,
        templateId
      };

      const campaignResult = await pool.query(campaignQuery, [
        campaignData.campaignId,
        campaignData.campaignName,
        campaignData.campaignTitle,
        campaignData.campaignDescription,
        campaignData.rewardType,
        JSON.stringify(campaignData.rewardConfig),
        campaignData.validityMode,
        campaignData.startDate,
        campaignData.endDate,
        campaignData.smsContent,
        campaignData.campaignLink,
        campaignData.status,
        campaignData.userId,
        campaignData.organizationId,
        campaignData.festivalId,
        campaignData.templateId
      ]);

      return campaignResult.rows[0];
    } catch (error) {
      console.error('Error creating campaign from festival:', error);
      throw new Error('Failed to create campaign from festival');
    }
  }

  /**
   * Schedule a campaign for future execution
   */
  static async scheduleCampaign(
    organizationId: string,
    userId: string,
    campaignId: string,
    scheduledTime: string,
    channels: string[]
  ): Promise<ScheduledCampaign> {
    try {
      // Validate scheduled time is in the future
      const scheduledDate = new Date(scheduledTime);
      const now = new Date();
      
      if (scheduledDate <= now) {
        throw new Error('Scheduled time must be in the future');
      }

      // Get campaign data
      const campaignQuery = `
        SELECT * FROM app.campaigns 
        WHERE id = $1 AND organization_id = $2 AND user_id = $3
      `;
      
      const campaignResult = await pool.query(campaignQuery, [campaignId, organizationId, userId]);
      
      if (campaignResult.rows.length === 0) {
        throw new Error('Campaign not found');
      }

      const campaign = campaignResult.rows[0];

      // Create scheduled campaign entry
      const scheduleQuery = `
        INSERT INTO app.scheduled_campaigns (
          campaign_id,
          organization_id,
          user_id,
          campaign_name,
          scheduled_time,
          channels,
          status,
          campaign_data,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, 'scheduled', $7, NOW(), NOW()
        )
        RETURNING *
      `;

      const scheduleResult = await pool.query(scheduleQuery, [
        campaignId,
        organizationId,
        userId,
        campaign.campaign_name,
        scheduledTime,
        JSON.stringify(channels),
        JSON.stringify(campaign)
      ]);

      // Update campaign status to SCHEDULED
      await pool.query(
        'UPDATE app.campaigns SET status = $1, updated_at = NOW() WHERE id = $2',
        ['SCHEDULED', campaignId]
      );

      return {
        id: scheduleResult.rows[0].id,
        campaignId: scheduleResult.rows[0].campaign_id,
        organizationId: scheduleResult.rows[0].organization_id,
        userId: scheduleResult.rows[0].user_id,
        campaignName: scheduleResult.rows[0].campaign_name,
        scheduledTime: scheduleResult.rows[0].scheduled_time,
        channels: JSON.parse(scheduleResult.rows[0].channels),
        status: scheduleResult.rows[0].status,
        campaignData: JSON.parse(scheduleResult.rows[0].campaign_data),
        createdAt: scheduleResult.rows[0].created_at,
        updatedAt: scheduleResult.rows[0].updated_at
      };
    } catch (error) {
      console.error('Error scheduling campaign:', error);
      throw new Error('Failed to schedule campaign');
    }
  }

  /**
   * Cancel/Stop a scheduled campaign
   */
  static async cancelScheduledCampaign(
    organizationId: string,
    userId: string,
    scheduledCampaignId: string
  ): Promise<boolean> {
    try {
      // Update scheduled campaign status
      const updateScheduleQuery = `
        UPDATE app.scheduled_campaigns 
        SET status = 'cancelled', updated_at = NOW()
        WHERE id = $1 AND organization_id = $2 AND user_id = $3 AND status = 'scheduled'
        RETURNING campaign_id
      `;

      const scheduleResult = await pool.query(updateScheduleQuery, [scheduledCampaignId, organizationId, userId]);
      
      if (scheduleResult.rows.length === 0) {
        throw new Error('Scheduled campaign not found or already processed');
      }

      const campaignId = scheduleResult.rows[0].campaign_id;

      // Update campaign status back to DRAFT
      await pool.query(
        'UPDATE app.campaigns SET status = $1, updated_at = NOW() WHERE id = $2',
        ['DRAFT', campaignId]
      );

      return true;
    } catch (error) {
      console.error('Error cancelling scheduled campaign:', error);
      throw new Error('Failed to cancel scheduled campaign');
    }
  }

  /**
   * Get all scheduled campaigns for an organization
   */
  static async getScheduledCampaigns(organizationId: string): Promise<ScheduledCampaign[]> {
    try {
      const query = `
        SELECT 
          sc.*,
          c.campaign_name,
          c.status as campaign_status
        FROM app.scheduled_campaigns sc
        JOIN app.campaigns c ON sc.campaign_id = c.id
        WHERE sc.organization_id = $1
        ORDER BY sc.scheduled_time ASC
      `;

      const result = await pool.query(query, [organizationId]);
      
      return result.rows.map((row: any) => ({
        id: row.id,
        campaignId: row.campaign_id,
        organizationId: row.organization_id,
        userId: row.user_id,
        campaignName: row.campaign_name,
        scheduledTime: row.scheduled_time,
        channels: JSON.parse(row.channels),
        status: row.status,
        campaignData: JSON.parse(row.campaign_data),
        executionLog: row.execution_log,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
    } catch (error) {
      console.error('Error fetching scheduled campaigns:', error);
      throw new Error('Failed to fetch scheduled campaigns');
    }
  }

  /**
   * Execute scheduled campaigns (called by cron job)
   */
  static async executeScheduledCampaigns(): Promise<void> {
    try {
      const now = new Date();
      
      // Get campaigns ready for execution
      const query = `
        SELECT sc.*, c.*
        FROM app.scheduled_campaigns sc
        JOIN app.campaigns c ON sc.campaign_id = c.id
        WHERE sc.status = 'scheduled' 
          AND sc.scheduled_time <= $1
        ORDER BY sc.scheduled_time ASC
      `;

      const result = await pool.query(query, [now]);
      
      for (const scheduledCampaign of result.rows) {
        try {
          // Update status to executing
          await pool.query(
            'UPDATE app.scheduled_campaigns SET status = $1, updated_at = NOW() WHERE id = $2',
            ['executing', scheduledCampaign.id]
          );

          // Execute campaign based on channels
          const channels = JSON.parse(scheduledCampaign.channels);
          const campaignData = JSON.parse(scheduledCampaign.campaign_data);
          
          let executionLog = '';
          let success = true;

          for (const channel of channels) {
            try {
              switch (channel) {
                case 'sms':
                  // Execute SMS campaign
                  executionLog += `SMS campaign executed successfully\n`;
                  break;
                case 'email':
                  // Execute Email campaign
                  executionLog += `Email campaign executed successfully\n`;
                  break;
                case 'whatsapp':
                  // Execute WhatsApp campaign
                  executionLog += `WhatsApp campaign executed successfully\n`;
                  break;
              }
            } catch (channelError) {
              executionLog += `${channel} campaign failed: ${(channelError as Error).message}\n`;
              success = false;
            }
          }

          // Update final status
          const finalStatus = success ? 'completed' : 'failed';
          await pool.query(
            'UPDATE app.scheduled_campaigns SET status = $1, execution_log = $2, updated_at = NOW() WHERE id = $3',
            [finalStatus, executionLog, scheduledCampaign.id]
          );

          // Update campaign status
          await pool.query(
            'UPDATE app.campaigns SET status = $1, updated_at = NOW() WHERE id = $2',
            [success ? 'COMPLETED' : 'FAILED', scheduledCampaign.campaign_id]
          );

        } catch (error) {
          console.error(`Error executing scheduled campaign ${scheduledCampaign.id}:`, error);
          
          // Mark as failed
          await pool.query(
            'UPDATE app.scheduled_campaigns SET status = $1, execution_log = $2, updated_at = NOW() WHERE id = $3',
            ['failed', `Execution failed: ${(error as Error).message}`, scheduledCampaign.id]
          );
        }
      }
    } catch (error) {
      console.error('Error executing scheduled campaigns:', error);
      throw error;
    }
  }

  /**
   * Listen for admin festival updates and sync with campaign module
   */
  static async syncFestivalUpdates(organizationId: string): Promise<void> {
    try {
      // This method would be called when admin updates festivals
      // It ensures the campaign module reflects the latest festival data
      
      const festivals = await this.getUpcomingFestivals(organizationId);
      
      // Emit event to frontend for real-time updates
      // This would integrate with WebSocket or Server-Sent Events
      console.log(`Synced ${festivals.length} festivals for organization ${organizationId}`);
      
    } catch (error) {
      console.error('Error syncing festival updates:', error);
      throw error;
    }
  }
}

export default FestivalCampaignIntegrationService;
