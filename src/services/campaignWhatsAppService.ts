/**
 * Campaign WhatsApp Service
 * Handles WhatsApp message delivery for campaigns
 */

import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';

interface CampaignWhatsAppData {
  campaignId: string;
  organizationId: string;
  campaignName: string;
  whatsappContent: string;
  campaignLink?: string;
  templateId?: string;
  recipientFilters?: {
    segmentIds?: string[];
    customerIds?: string[];
    tags?: string[];
    status?: string;
  };
  scheduleTime?: Date;
  sendImmediately?: boolean;
}

export class CampaignWhatsAppService {
  /**
   * Send campaign WhatsApp messages to customers
   */
  static async sendCampaignWhatsApp(whatsappData: CampaignWhatsAppData): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get campaign details and link
      const campaignDetails = await this.getCampaignWithLink(whatsappData.campaignId, whatsappData.organizationId);
      
      if (!campaignDetails) {
        throw new Error('Campaign not found');
      }

      // Get customers with WhatsApp numbers based on filters
      const customers = await this.getCustomersForCampaign(whatsappData.organizationId, whatsappData.recipientFilters);

      if (customers.length === 0) {
        console.warn('[Campaign WhatsApp] No customers found matching criteria');
        return {
          success: false,
          message: 'No customers found matching criteria',
          sent: 0,
          failed: 0
        };
      }

      // Prepare WhatsApp content with campaign link
      const whatsappContent = this.prepareWhatsAppContent(
        whatsappData.whatsappContent,
        campaignDetails.campaignLink || whatsappData.campaignLink
      );

      // Send WhatsApp messages to all customers
      const whatsappResults = {
        sent: 0,
        failed: 0,
        errors: [] as any[]
      };

      for (const customer of customers) {
        if (!customer.whatsapp_number) {
          console.warn(`[Campaign WhatsApp] Customer ${customer.id} has no WhatsApp number`);
          whatsappResults.failed++;
          continue;
        }

        try {
          // Personalize WhatsApp message for customer
          const personalizedMessage = this.personalizeWhatsApp(whatsappContent, customer);

          // Send WhatsApp message (integrate with WhatsApp Business API)
          await this.sendWhatsAppMessage(customer.whatsapp_number, personalizedMessage);

          whatsappResults.sent++;

          // Track WhatsApp delivery
          await this.trackWhatsAppDelivery(
            whatsappData.campaignId,
            whatsappData.organizationId,
            customer.id,
            customer.whatsapp_number,
            'sent'
          );

        } catch (error) {
          console.error(`[Campaign WhatsApp] Failed to send to ${customer.whatsapp_number}:`, error);
          whatsappResults.failed++;
          whatsappResults.errors.push({
            customerId: customer.id,
            whatsappNumber: customer.whatsapp_number,
            error: error instanceof Error ? error.message : String(error)
          });

          // Track failed delivery
          await this.trackWhatsAppDelivery(
            whatsappData.campaignId,
            whatsappData.organizationId,
            customer.id,
            customer.whatsapp_number,
            'failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      }

      // Update campaign performance
      await this.updateCampaignPerformance(
        whatsappData.campaignId,
        whatsappResults.sent,
        whatsappResults.failed
      );

      await client.query('COMMIT');

      return {
        success: true,
        message: `Campaign WhatsApp messages sent successfully`,
        sent: whatsappResults.sent,
        failed: whatsappResults.failed,
        totalCustomers: customers.length,
        errors: whatsappResults.errors.length > 0 ? whatsappResults.errors : undefined
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('[Campaign WhatsApp] Error sending campaign WhatsApp:', error);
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
   * Get customers with WhatsApp numbers based on campaign filters
   */
  static async getCustomersForCampaign(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        c.id,
        c.firstname,
        c.lastname,
        c.whatsapp_number,
        c.customer_tier,
        c.customer_status,
        c.tags,
        c.whatsapp_subscribed
      FROM app.customers c
      WHERE c.organization_id = $1 
      AND c.whatsapp_number IS NOT NULL
      AND c.whatsapp_number != ''
      AND c.whatsapp_subscribed = true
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
   * Prepare WhatsApp content with campaign link
   */
  static prepareWhatsAppContent(content: string, campaignLink?: string): string {
    let whatsappText = content;

    // Add campaign link if available and not already in content
    if (campaignLink && !content.includes(campaignLink)) {
      whatsappText += `\n\n🔗 ${campaignLink}`;
    }

    return whatsappText;
  }

  /**
   * Personalize WhatsApp message for customer
   */
  static personalizeWhatsApp(whatsappContent: string, customer: any): string {
    const customerName = `${customer.firstname || ''} ${customer.lastname || ''}`.trim() || 'Customer';
    
    // Replace personalization variables
    let personalizedMessage = whatsappContent
      .replace(/{{customer_name}}/g, customerName)
      .replace(/{{first_name}}/g, customer.firstname || 'there')
      .replace(/{{last_name}}/g, customer.lastname || '');

    return personalizedMessage;
  }

  /**
   * Send WhatsApp message via provider (integrate with WhatsApp Business API)
   */
  static async sendWhatsAppMessage(whatsappNumber: string, message: string): Promise<void> {
    // TODO: Integrate with WhatsApp Business API
    // Example: Meta WhatsApp Business API, Twilio WhatsApp API, etc.
    
    console.log(`[Campaign WhatsApp] Sending to ${whatsappNumber}:`, message);
    
    // For now, just log the message (replace with actual WhatsApp API call)
    // Example Meta WhatsApp Business API integration:
    /*
    const axios = require('axios');
    
    await axios.post(`https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      messaging_product: 'whatsapp',
      to: whatsappNumber,
      type: 'text',
      text: { body: message }
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    */
    
    // Simulate WhatsApp sending delay
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Track WhatsApp delivery
   */
  static async trackWhatsAppDelivery(
    campaignId: string,
    organizationId: string,
    customerId: string,
    whatsappNumber: string,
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
        `whatsapp_${status}`,
        JSON.stringify({
          customerId,
          whatsappNumber,
          status,
          errorMessage,
          timestamp: new Date()
        })
      ]);
    } catch (error) {
      console.error('[Campaign WhatsApp] Failed to track WhatsApp delivery:', error);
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
          ) VALUES ($1, $2, 'whatsapp', $3, $4, 0, 0, 0)
        `, [campaignId, today, sentCount + failedCount, sentCount]);
      }
    } catch (error) {
      console.error('[Campaign WhatsApp] Failed to update campaign performance:', error);
    }
  }

  /**
   * Send test WhatsApp message
   */
  static async sendTestWhatsApp(
    campaignId: string,
    organizationId: string,
    testWhatsAppNumber: string,
    whatsappContent: string,
    campaignLink?: string
  ): Promise<any> {
    try {
      const fullWhatsAppContent = this.prepareWhatsAppContent(whatsappContent, campaignLink);

      await this.sendWhatsAppMessage(testWhatsAppNumber, fullWhatsAppContent);

      return {
        success: true,
        message: `Test WhatsApp message sent to ${testWhatsAppNumber}`
      };
    } catch (error) {
      console.error('[Campaign WhatsApp] Failed to send test WhatsApp:', error);
      throw error;
    }
  }

  /**
   * Schedule campaign WhatsApp
   */
  static async scheduleCampaignWhatsApp(whatsappData: CampaignWhatsAppData): Promise<any> {
    // Store scheduled WhatsApp message in database
    const query = `
      INSERT INTO app.campaign_scheduled_messages (
        campaign_id, organization_id, channel, message_data, scheduled_time, status
      ) VALUES ($1, $2, 'whatsapp', $3, $4, 'pending')
      RETURNING *
    `;

    const result = await pool.query(query, [
      whatsappData.campaignId,
      whatsappData.organizationId,
      JSON.stringify(whatsappData),
      whatsappData.scheduleTime || new Date()
    ]);

    return result.rows[0];
  }
}

export default CampaignWhatsAppService;
