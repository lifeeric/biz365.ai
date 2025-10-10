/**
 * Campaign Email Service
 * Handles automated email delivery for campaigns using SMTP
 */

import { sendMail, isMailEnabled } from './mailer';
import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';

interface CampaignEmailData {
  campaignId: string;
  organizationId: string;
  campaignName: string;
  campaignTitle?: string;
  emailSubject: string;
  emailContent: string;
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

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export class CampaignEmailService {
  /**
   * Send campaign emails to customers
   */
  static async sendCampaignEmails(emailData: CampaignEmailData): Promise<any> {
    if (!isMailEnabled()) {
      console.warn('[Campaign Email] Email is disabled. Set EMAIL_ENABLED=true to enable.');
      return {
        success: false,
        message: 'Email service is disabled',
        sent: 0,
        failed: 0
      };
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get campaign details and link
      const campaignDetails = await this.getCampaignWithLink(emailData.campaignId, emailData.organizationId);
      
      if (!campaignDetails) {
        throw new Error('Campaign not found');
      }

      // Get customer email addresses based on filters
      const customers = await this.getCustomersForCampaign(emailData.organizationId, emailData.recipientFilters);

      if (customers.length === 0) {
        console.warn('[Campaign Email] No customers found matching criteria');
        return {
          success: false,
          message: 'No customers found matching criteria',
          sent: 0,
          failed: 0
        };
      }

      // Generate email template with campaign link
      const emailTemplate = this.generateEmailTemplate({
        campaignName: emailData.campaignName,
        campaignTitle: emailData.campaignTitle,
        emailSubject: emailData.emailSubject,
        emailContent: emailData.emailContent,
        campaignLink: campaignDetails.campaignLink || emailData.campaignLink,
        organizationId: emailData.organizationId
      });

      // Send emails to all customers
      const emailResults = {
        sent: 0,
        failed: 0,
        errors: [] as any[]
      };

      for (const customer of customers) {
        if (!customer.email) {
          console.warn(`[Campaign Email] Customer ${customer.id} has no email address`);
          emailResults.failed++;
          continue;
        }

        try {
          // Personalize email for customer
          const personalizedTemplate = this.personalizeEmail(emailTemplate, customer, campaignDetails);

          // Send email via SMTP
          await sendMail({
            to: customer.email,
            subject: personalizedTemplate.subject,
            html: personalizedTemplate.html,
            text: personalizedTemplate.text
          });

          emailResults.sent++;

          // Track email delivery
          await this.trackEmailDelivery(
            emailData.campaignId,
            emailData.organizationId,
            customer.id,
            customer.email,
            'sent'
          );

        } catch (error) {
          console.error(`[Campaign Email] Failed to send to ${customer.email}:`, error);
          emailResults.failed++;
          emailResults.errors.push({
            customerId: customer.id,
            email: customer.email,
            error: error instanceof Error ? error.message : String(error)
          });

          // Track failed delivery
          await this.trackEmailDelivery(
            emailData.campaignId,
            emailData.organizationId,
            customer.id,
            customer.email,
            'failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      }

      // Update campaign performance
      await this.updateCampaignPerformance(
        emailData.campaignId,
        emailResults.sent,
        emailResults.failed
      );

      await client.query('COMMIT');

      return {
        success: true,
        message: `Campaign emails sent successfully`,
        sent: emailResults.sent,
        failed: emailResults.failed,
        totalCustomers: customers.length,
        errors: emailResults.errors.length > 0 ? emailResults.errors : undefined
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('[Campaign Email] Error sending campaign emails:', error);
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
        cl.link_code,
        cl.qr_code_url
      FROM app.campaigns c
      LEFT JOIN app.campaign_links cl ON c.id = cl.campaign_id
      WHERE c.id = $1 AND c.organization_id = $2
    `;

    const result = await pool.query(query, [campaignId, organizationId]);
    return result.rows[0];
  }

  /**
   * Get customers based on campaign filters
   */
  static async getCustomersForCampaign(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        c.id,
        c.firstname,
        c.lastname,
        c.email,
        c.customer_tier,
        c.customer_status,
        c.tags
      FROM app.customers c
      WHERE c.organization_id = $1 
      AND c.email IS NOT NULL 
      AND c.email != ''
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
   * Generate email template with campaign link
   */
  static generateEmailTemplate(data: {
    campaignName: string;
    campaignTitle?: string;
    emailSubject: string;
    emailContent: string;
    campaignLink?: string;
    organizationId: string;
  }): EmailTemplate {
    const { campaignName, campaignTitle, emailSubject, emailContent, campaignLink } = data;

    // Generate HTML email with campaign link
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${emailSubject}</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f4f4f4;
    }
    .email-container {
      background-color: #ffffff;
      border-radius: 10px;
      padding: 30px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      padding-bottom: 20px;
      border-bottom: 3px solid #FFD700;
    }
    .header h1 {
      color: #1a1a1a;
      margin: 0;
      font-size: 24px;
    }
    .content {
      padding: 30px 0;
      color: #555;
    }
    .campaign-link {
      display: block;
      text-align: center;
      margin: 30px 0;
    }
    .campaign-button {
      display: inline-block;
      padding: 15px 40px;
      background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
      color: #000000;
      text-decoration: none;
      border-radius: 30px;
      font-weight: bold;
      font-size: 16px;
      transition: transform 0.2s;
      box-shadow: 0 4px 15px rgba(255, 215, 0, 0.3);
    }
    .campaign-button:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(255, 215, 0, 0.4);
    }
    .campaign-link-text {
      display: block;
      margin-top: 15px;
      font-size: 12px;
      color: #888;
      word-break: break-all;
    }
    .footer {
      text-align: center;
      padding-top: 20px;
      border-top: 1px solid #e0e0e0;
      color: #888;
      font-size: 12px;
    }
    .footer a {
      color: #FFD700;
      text-decoration: none;
    }
    @media only screen and (max-width: 600px) {
      body {
        padding: 10px;
      }
      .email-container {
        padding: 20px;
      }
      .campaign-button {
        padding: 12px 30px;
        font-size: 14px;
      }
    }
  </style>
</head>
<body>
  <div class="email-container">
    <div class="header">
      <h1>🎯 ${campaignTitle || campaignName}</h1>
    </div>
    <div class="content">
      ${emailContent}
    </div>
    ${campaignLink ? `
    <div class="campaign-link">
      <a href="${campaignLink}" class="campaign-button">
        🎁 Click Here to Access Campaign
      </a>
      <span class="campaign-link-text">
        Campaign Link: ${campaignLink}
      </span>
    </div>
    ` : ''}
    <div class="footer">
      <p>
        Powered by <a href="https://biz365.ai">Biz365.ai</a><br>
        If you no longer wish to receive these emails, please contact us.
      </p>
    </div>
  </div>
</body>
</html>
    `;

    // Generate plain text version
    const text = `
${campaignTitle || campaignName}

${emailContent.replace(/<[^>]*>/g, '')}

${campaignLink ? `Campaign Link: ${campaignLink}` : ''}

---
Powered by Biz365.ai
If you no longer wish to receive these emails, please contact us.
    `;

    return {
      subject: emailSubject,
      html,
      text
    };
  }

  /**
   * Personalize email for customer
   */
  static personalizeEmail(template: EmailTemplate, customer: any, campaignDetails: any): EmailTemplate {
    const customerName = `${customer.firstname || ''} ${customer.lastname || ''}`.trim() || 'Valued Customer';
    
    // Replace personalization variables
    const personalizedHtml = template.html
      .replace(/{{customer_name}}/g, customerName)
      .replace(/{{first_name}}/g, customer.firstname || 'there')
      .replace(/{{last_name}}/g, customer.lastname || '')
      .replace(/{{email}}/g, customer.email || '');

    const personalizedText = template.text
      .replace(/{{customer_name}}/g, customerName)
      .replace(/{{first_name}}/g, customer.firstname || 'there')
      .replace(/{{last_name}}/g, customer.lastname || '')
      .replace(/{{email}}/g, customer.email || '');

    const personalizedSubject = template.subject
      .replace(/{{customer_name}}/g, customerName)
      .replace(/{{first_name}}/g, customer.firstname || '');

    return {
      subject: personalizedSubject,
      html: personalizedHtml,
      text: personalizedText
    };
  }

  /**
   * Track email delivery
   */
  static async trackEmailDelivery(
    campaignId: string,
    organizationId: string,
    customerId: string,
    email: string,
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
        `email_${status}`,
        JSON.stringify({
          customerId,
          email,
          status,
          errorMessage,
          timestamp: new Date()
        })
      ]);
    } catch (error) {
      console.error('[Campaign Email] Failed to track email delivery:', error);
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
          ) VALUES ($1, $2, 'email', $3, $4, 0, 0, 0)
        `, [campaignId, today, sentCount + failedCount, sentCount]);
      }
    } catch (error) {
      console.error('[Campaign Email] Failed to update campaign performance:', error);
    }
  }

  /**
   * Schedule campaign email
   */
  static async scheduleCampaignEmail(emailData: CampaignEmailData): Promise<any> {
    // Store scheduled email in database
    const query = `
      INSERT INTO app.campaign_scheduled_emails (
        campaign_id, organization_id, email_data, scheduled_time, status
      ) VALUES ($1, $2, $3, $4, 'pending')
      RETURNING *
    `;

    const result = await pool.query(query, [
      emailData.campaignId,
      emailData.organizationId,
      JSON.stringify(emailData),
      emailData.scheduleTime || new Date()
    ]);

    return result.rows[0];
  }

  /**
   * Send test email
   */
  static async sendTestEmail(
    campaignId: string,
    organizationId: string,
    testEmail: string,
    emailContent: string,
    campaignLink?: string
  ): Promise<any> {
    if (!isMailEnabled()) {
      return {
        success: false,
        message: 'Email service is disabled'
      };
    }

    try {
      const template = this.generateEmailTemplate({
        campaignName: 'Test Campaign',
        campaignTitle: 'Test Campaign Email',
        emailSubject: 'Test: Campaign Email Preview',
        emailContent,
        campaignLink,
        organizationId
      });

      await sendMail({
        to: testEmail,
        subject: template.subject,
        html: template.html,
        text: template.text
      });

      return {
        success: true,
        message: `Test email sent to ${testEmail}`
      };
    } catch (error) {
      console.error('[Campaign Email] Failed to send test email:', error);
      throw error;
    }
  }
}

export default CampaignEmailService;
