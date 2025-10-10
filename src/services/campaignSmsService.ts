/**
 * Campaign SMS Service
 * Handles SMS delivery for campaigns
 */

import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';

interface CampaignSmsData {
  campaignId: string;
  organizationId: string;
  campaignName: string;
  smsContent: string;
  campaignLink?: string;
  recipientFilters?: {
    segmentIds?: string[];
    customerIds?: string[];
    tags?: string[];
    status?: string;
  };
  scheduleTime?: Date;
  sendImmediately?: boolean;
}

export class CampaignSmsService {
  /**
   * Send campaign SMS to customers
   */
  static async sendCampaignSms(smsData: CampaignSmsData): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get campaign details and link
      const campaignDetails = await this.getCampaignWithLink(smsData.campaignId, smsData.organizationId);
      
      if (!campaignDetails) {
        throw new Error('Campaign not found');
      }

      // Get customers with phone numbers based on filters
      const customers = await this.getCustomersForCampaign(smsData.organizationId, smsData.recipientFilters);

      if (customers.length === 0) {
        console.warn('[Campaign SMS] No customers found matching criteria');
        return {
          success: false,
          message: 'No customers found matching criteria',
          sent: 0,
          failed: 0
        };
      }

      // Prepare SMS content with campaign link
      const smsContent = this.prepareSmsContent(
        smsData.smsContent,
        campaignDetails.campaignLink || smsData.campaignLink
      );

      // Send SMS to all customers
      const smsResults = {
        sent: 0,
        failed: 0,
        errors: [] as any[]
      };

      for (const customer of customers) {
        if (!customer.phone && !customer.whatsapp_number) {
          console.warn(`[Campaign SMS] Customer ${customer.id} has no phone number`);
          smsResults.failed++;
          continue;
        }

        const phoneNumber = customer.phone || customer.whatsapp_number;

        try {
          // Personalize SMS for customer
          const personalizedSms = this.personalizeSms(smsContent, customer);

          // Send SMS (integrate with your SMS provider)
          await this.sendSms(phoneNumber, personalizedSms);

          smsResults.sent++;

          // Track SMS delivery
          await this.trackSmsDelivery(
            smsData.campaignId,
            smsData.organizationId,
            customer.id,
            phoneNumber,
            'sent'
          );

        } catch (error) {
          console.error(`[Campaign SMS] Failed to send to ${phoneNumber}:`, error);
          smsResults.failed++;
          smsResults.errors.push({
            customerId: customer.id,
            phone: phoneNumber,
            error: error instanceof Error ? error.message : String(error)
          });

          // Track failed delivery
          await this.trackSmsDelivery(
            smsData.campaignId,
            smsData.organizationId,
            customer.id,
            phoneNumber,
            'failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      }

      // Update campaign performance
      await this.updateCampaignPerformance(
        smsData.campaignId,
        smsResults.sent,
        smsResults.failed
      );

      await client.query('COMMIT');

      return {
        success: true,
        message: `Campaign SMS sent successfully`,
        sent: smsResults.sent,
        failed: smsResults.failed,
        totalCustomers: customers.length,
        errors: smsResults.errors.length > 0 ? smsResults.errors : undefined
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('[Campaign SMS] Error sending campaign SMS:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get campaign details with campaign link
   */
  static async getCampaignWithLink(campaignId: string, organizationId: string): Promise<any> {
    const query = `
      SELECT 
        c.*,
        cl.full_url as campaign_link,
        cl.link_code
      FROM app.campaigns c
      LEFT JOIN app.campaign_links cl ON c.id = cl.campaign_id
      WHERE c.id = $1 AND c.organization_id = $2
    `;

    const result = await pool.query(query, [campaignId, organizationId]);
    return result.rows[0];
  }

  /**
   * Get customers with phone numbers based on campaign filters
   */
  static async getCustomersForCampaign(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        c.id,
        c.firstname,
        c.lastname,
        c.phone,
        c.whatsapp_number,
        c.customer_tier,
        c.customer_status,
        c.tags
      FROM app.customers c
      WHERE c.organization_id = $1 
      AND (c.phone IS NOT NULL OR c.whatsapp_number IS NOT NULL)
      AND (c.phone != '' OR c.whatsapp_number != '')
      AND c.customer_status = 'active'
      AND c.deleted_at IS NULL
    `;

    const values: any[] = [organizationId];

    // Apply segment filter
    if (filters?.segmentIds && filters.segmentIds.length > 0) {
      query += ` AND c.id IN (
        SELECT customer_id FROM app.customer_segments 
        WHERE segment_id = ANY($${values.length + 1})
      )`;
      values.push(filters.segmentIds);
    }

    // Apply specific customer IDs filter
    if (filters?.customerIds && filters.customerIds.length > 0) {
      query += ` AND c.id = ANY($${values.length + 1})`;
      values.push(filters.customerIds);
    }

    // Apply tags filter
    if (filters?.tags && filters.tags.length > 0) {
      query += ` AND c.tags ?| $${values.length + 1}`;
      values.push(filters.tags);
    }

    // Apply status filter
    if (filters?.status) {
      query += ` AND c.customer_status = $${values.length + 1}`;
      values.push(filters.status);
    }

    query += ` ORDER BY c.created_at DESC`;

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Prepare SMS content with campaign link
   */
  static prepareSmsContent(content: string, campaignLink?: string): string {
    let smsText = content;

    // Add campaign link if available and not already in content
    if (campaignLink && !content.includes(campaignLink)) {
      smsText += `\n\n🔗 ${campaignLink}`;
    }

    // Ensure SMS is within character limits (160 for single SMS, 1530 for concatenated)
    if (smsText.length > 1530) {
      smsText = smsText.substring(0, 1520) + '... ' + campaignLink;
    }

    return smsText;
  }

  /**
   * Personalize SMS for customer
   */
  static personalizeSms(smsContent: string, customer: any): string {
    const customerName = `${customer.firstname || ''} ${customer.lastname || ''}`.trim() || 'Customer';
    
    // Replace personalization variables
    let personalizedSms = smsContent
      .replace(/{{customer_name}}/g, customerName)
      .replace(/{{first_name}}/g, customer.firstname || 'there')
      .replace(/{{last_name}}/g, customer.lastname || '');

    return personalizedSms;
  }

  /**
   * Send SMS via provider (integrate with Twilio, AWS SNS, etc.)
   */
  static async sendSms(phoneNumber: string, message: string): Promise<void> {
    // TODO: Integrate with your SMS provider
    // Example: Twilio, AWS SNS, Vonage, etc.
    
    console.log(`[Campaign SMS] Sending to ${phoneNumber}:`, message);
    
    // For now, just log the SMS (replace with actual SMS API call)
    // Example Twilio integration:
    /*
    const twilio = require('twilio');
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    
    await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phoneNumber
    });
    */
    
    // Simulate SMS sending delay
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Track SMS delivery
   */
  static async trackSmsDelivery(
    campaignId: string,
    organizationId: string,
    customerId: string,
    phone: string,
    status: 'sent' | 'failed',
    errorMessage?: string
  ): Promise<void> {
    try {
      await pool.query(`
        INSERT INTO app.campaign_analytics (
          campaign_id, organization_id, event_type, event_data
        ) VALUES ($1, $2, $3, $4)
      `, [
        campaignId,
        organizationId,
        `sms_${status}`,
        JSON.stringify({
          customerId,
          phone,
          status,
          errorMessage,
          timestamp: new Date()
        })
      ]);
    } catch (error) {
      console.error('[Campaign SMS] Failed to track SMS delivery:', error);
    }
  }

  /**
   * Update campaign performance metrics
   */
  static async updateCampaignPerformance(
    campaignId: string,
    sentCount: number,
    failedCount: number
  ): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    
    try {
      // Check if performance record exists for today
      const existing = await pool.query(`
        SELECT id FROM app.campaign_performance
        WHERE campaign_id = $1 AND performance_date = $2
      `, [campaignId, today]);

      if (existing.rows.length > 0) {
        // Update existing record
        await pool.query(`
          UPDATE app.campaign_performance
          SET 
            sent_count = sent_count + $1,
            delivered_count = delivered_count + $2,
            updated_at = NOW()
          WHERE campaign_id = $3 AND performance_date = $4
        `, [sentCount + failedCount, sentCount, campaignId, today]);
      } else {
        // Create new record
        await pool.query(`
          INSERT INTO app.campaign_performance (
            campaign_id, performance_date, channel,
            sent_count, delivered_count, opened_count,
            clicked_count, converted_count
          ) VALUES ($1, $2, 'sms', $3, $4, 0, 0, 0)
        `, [campaignId, today, sentCount + failedCount, sentCount]);
      }
    } catch (error) {
      console.error('[Campaign SMS] Failed to update campaign performance:', error);
    }
  }

  /**
   * Schedule campaign SMS
   */
  static async scheduleCampaignSms(smsData: CampaignSmsData): Promise<any> {
    // Store scheduled SMS in database
    const query = `
      INSERT INTO app.campaign_scheduled_messages (
        campaign_id, organization_id, channel, message_data, scheduled_time, status
      ) VALUES ($1, $2, 'sms', $3, $4, 'pending')
      RETURNING *
    `;

    const result = await pool.query(query, [
      smsData.campaignId,
      smsData.organizationId,
      JSON.stringify(smsData),
      smsData.scheduleTime || new Date()
    ]);

    return result.rows[0];
  }

  /**
   * Send test SMS
   */
  static async sendTestSms(
    campaignId: string,
    organizationId: string,
    testPhone: string,
    smsContent: string,
    campaignLink?: string
  ): Promise<any> {
    try {
      const fullSmsContent = this.prepareSmsContent(smsContent, campaignLink);

      await this.sendSms(testPhone, fullSmsContent);

      return {
        success: true,
        message: `Test SMS sent to ${testPhone}`
      };
    } catch (error) {
      console.error('[Campaign SMS] Failed to send test SMS:', error);
      throw error;
    }
  }
}

export default CampaignSmsService;
