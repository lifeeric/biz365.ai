import { pool } from '../db/database';
import { CronJob } from 'cron';

export class BirthdayAnniversaryAutoCampaignService {
  private static instance: BirthdayAnniversaryAutoCampaignService;
  private birthdayJob: CronJob | null = null;
  private anniversaryJob: CronJob | null = null;

  private constructor() {}

  public static getInstance(): BirthdayAnniversaryAutoCampaignService {
    if (!BirthdayAnniversaryAutoCampaignService.instance) {
      BirthdayAnniversaryAutoCampaignService.instance = new BirthdayAnniversaryAutoCampaignService();
    }
    return BirthdayAnniversaryAutoCampaignService.instance;
  }

  /**
   * Start the automated birthday and anniversary campaign service
   */
  public start(): void {
    console.log('🎂 Starting Birthday & Anniversary AutoCampaign Service...');
    
    // Run birthday campaigns daily at 9:00 AM
    this.birthdayJob = new CronJob('0 9 * * *', async () => {
      await this.processBirthdayCampaigns();
    }, null, true, 'UTC');

    // Run anniversary campaigns daily at 10:00 AM
    this.anniversaryJob = new CronJob('0 10 * * *', async () => {
      await this.processAnniversaryCampaigns();
    }, null, true, 'UTC');

    console.log('✅ Birthday & Anniversary AutoCampaign Service started');
  }

  /**
   * Stop the automated service
   */
  public stop(): void {
    if (this.birthdayJob) {
      this.birthdayJob.stop();
      this.birthdayJob = null;
    }
    if (this.anniversaryJob) {
      this.anniversaryJob.stop();
      this.anniversaryJob = null;
    }
    console.log('🛑 Birthday & Anniversary AutoCampaign Service stopped');
  }

  /**
   * Process birthday campaigns for today
   */
  private async processBirthdayCampaigns(): Promise<void> {
    try {
      console.log('🎂 Processing birthday campaigns...');

      // Get all organizations with birthday automation enabled
      const organizations = await pool.query(`
        SELECT DISTINCT organization_id, user_id
        FROM app.autocampaign_settings
        WHERE always_wish_birthdays = true AND auto_execution_enabled = true
      `);

      for (const org of organizations.rows) {
        await this.processBirthdaysForOrganization(org.organization_id, org.user_id);
      }

      console.log('✅ Birthday campaigns processed');
    } catch (error) {
      console.error('❌ Error processing birthday campaigns:', error);
    }
  }

  /**
   * Process anniversary campaigns for today
   */
  private async processAnniversaryCampaigns(): Promise<void> {
    try {
      console.log('🎉 Processing anniversary campaigns...');

      // Get all organizations with anniversary automation enabled
      const organizations = await pool.query(`
        SELECT DISTINCT organization_id, user_id
        FROM app.autocampaign_settings
        WHERE always_wish_anniversaries = true AND auto_execution_enabled = true
      `);

      for (const org of organizations.rows) {
        await this.processAnniversariesForOrganization(org.organization_id, org.user_id);
      }

      console.log('✅ Anniversary campaigns processed');
    } catch (error) {
      console.error('❌ Error processing anniversary campaigns:', error);
    }
  }

  /**
   * Process birthdays for a specific organization
   */
  private async processBirthdaysForOrganization(organizationId: string, userId: string): Promise<void> {
    try {
      // Get customers with birthdays today
      const customers = await pool.query(`
        SELECT 
          id, first_name, last_name, email, phone, birth_date,
          EXTRACT(YEAR FROM AGE(birth_date)) as age
        FROM app.customers
        WHERE organization_id = $1 
          AND birth_date IS NOT NULL
          AND EXTRACT(MONTH FROM birth_date) = EXTRACT(MONTH FROM CURRENT_DATE)
          AND EXTRACT(DAY FROM birth_date) = EXTRACT(DAY FROM CURRENT_DATE)
      `, [organizationId]);

      if (customers.rows.length === 0) {
        console.log(`📅 No birthdays today for organization ${organizationId}`);
        return;
      }

      console.log(`🎂 Found ${customers.rows.length} birthdays for organization ${organizationId}`);

      // Get default birthday template
      const template = await pool.query(`
        SELECT * FROM app.autocampaign_templates
        WHERE organization_id = $1 AND user_id = $2 
          AND template_type = 'birthday' AND is_default = true
        LIMIT 1
      `, [organizationId, userId]);

      if (template.rows.length === 0) {
        console.log(`⚠️ No birthday template found for organization ${organizationId}`);
        return;
      }

      const templateData = template.rows[0];

      // Create and execute birthday campaign
      for (const customer of customers.rows) {
        await this.executeBirthdayCampaign(organizationId, userId, customer, templateData);
      }

    } catch (error) {
      console.error(`❌ Error processing birthdays for organization ${organizationId}:`, error);
    }
  }

  /**
   * Process anniversaries for a specific organization
   */
  private async processAnniversariesForOrganization(organizationId: string, userId: string): Promise<void> {
    try {
      // Get customers with anniversaries today
      const customers = await pool.query(`
        SELECT 
          id, first_name, last_name, email, phone, anniversary_date,
          EXTRACT(YEAR FROM AGE(anniversary_date)) as years
        FROM app.customers
        WHERE organization_id = $1 
          AND anniversary_date IS NOT NULL
          AND EXTRACT(MONTH FROM anniversary_date) = EXTRACT(MONTH FROM CURRENT_DATE)
          AND EXTRACT(DAY FROM anniversary_date) = EXTRACT(DAY FROM CURRENT_DATE)
      `, [organizationId]);

      if (customers.rows.length === 0) {
        console.log(`📅 No anniversaries today for organization ${organizationId}`);
        return;
      }

      console.log(`🎉 Found ${customers.rows.length} anniversaries for organization ${organizationId}`);

      // Get default anniversary template
      const template = await pool.query(`
        SELECT * FROM app.autocampaign_templates
        WHERE organization_id = $1 AND user_id = $2 
          AND template_type = 'anniversary' AND is_default = true
        LIMIT 1
      `, [organizationId, userId]);

      if (template.rows.length === 0) {
        console.log(`⚠️ No anniversary template found for organization ${organizationId}`);
        return;
      }

      const templateData = template.rows[0];

      // Create and execute anniversary campaign
      for (const customer of customers.rows) {
        await this.executeAnniversaryCampaign(organizationId, userId, customer, templateData);
      }

    } catch (error) {
      console.error(`❌ Error processing anniversaries for organization ${organizationId}:`, error);
    }
  }

  /**
   * Execute birthday campaign for a customer
   */
  private async executeBirthdayCampaign(organizationId: string, userId: string, customer: any, template: any): Promise<void> {
    try {
      // Generate AutoCampaign ID
      const autocampaignIdResult = await pool.query('SELECT generate_autocampaign_id() as id');
      const autocampaignId = autocampaignIdResult.rows[0].id;

      // Create personalized content
      const personalizedContent = this.personalizeContent(template.content_template, customer, 'birthday');

      // Create campaign history record
      const historyResult = await pool.query(`
        INSERT INTO app.autocampaign_history (
          organization_id, user_id, autocampaign_id, name, type, offer_mode,
          execution_status, target_audience_count, config_snapshot,
          execution_started_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        RETURNING *
      `, [
        organizationId, userId, autocampaignId, 
        `Happy Birthday ${customer.first_name}!`, 'birthday', 'loyalty_incentive',
        'running', 1, JSON.stringify({
          customer: customer,
          template: template,
          personalized_content: personalizedContent
        })
      ]);

      const historyId = historyResult.rows[0].id;

      // Execute delivery (simulate for now)
      await this.executeDelivery(historyId, customer, personalizedContent, template);

      // Update execution status
      await pool.query(`
        UPDATE app.autocampaign_history
        SET execution_status = 'completed', execution_completed_at = NOW(),
            successful_deliveries = 1, loyalty_points_issued = $1
        WHERE id = $2
      `, [template.offer_template?.loyalty_points || 10, historyId]);

      console.log(`🎂 Birthday campaign executed for ${customer.first_name} ${customer.last_name}`);

    } catch (error) {
      console.error(`❌ Error executing birthday campaign for customer ${customer.id}:`, error);
    }
  }

  /**
   * Execute anniversary campaign for a customer
   */
  private async executeAnniversaryCampaign(organizationId: string, userId: string, customer: any, template: any): Promise<void> {
    try {
      // Generate AutoCampaign ID
      const autocampaignIdResult = await pool.query('SELECT generate_autocampaign_id() as id');
      const autocampaignId = autocampaignIdResult.rows[0].id;

      // Create personalized content
      const personalizedContent = this.personalizeContent(template.content_template, customer, 'anniversary');

      // Create campaign history record
      const historyResult = await pool.query(`
        INSERT INTO app.autocampaign_history (
          organization_id, user_id, autocampaign_id, name, type, offer_mode,
          execution_status, target_audience_count, config_snapshot,
          execution_started_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        RETURNING *
      `, [
        organizationId, userId, autocampaignId, 
        `Happy Anniversary ${customer.first_name}!`, 'anniversary', 'loyalty_incentive',
        'running', 1, JSON.stringify({
          customer: customer,
          template: template,
          personalized_content: personalizedContent
        })
      ]);

      const historyId = historyResult.rows[0].id;

      // Execute delivery (simulate for now)
      await this.executeDelivery(historyId, customer, personalizedContent, template);

      // Update execution status
      await pool.query(`
        UPDATE app.autocampaign_history
        SET execution_status = 'completed', execution_completed_at = NOW(),
            successful_deliveries = 1, loyalty_points_issued = $1
        WHERE id = $2
      `, [template.offer_template?.loyalty_points || 15, historyId]);

      console.log(`🎉 Anniversary campaign executed for ${customer.first_name} ${customer.last_name}`);

    } catch (error) {
      console.error(`❌ Error executing anniversary campaign for customer ${customer.id}:`, error);
    }
  }

  /**
   * Personalize content based on customer data
   */
  private personalizeContent(contentTemplate: any, customer: any, type: 'birthday' | 'anniversary'): any {
    const personalized = { ...contentTemplate };

    if (personalized.subject) {
      personalized.subject = personalized.subject
        .replace('{{name}}', customer.first_name)
        .replace('{{firstName}}', customer.first_name)
        .replace('{{lastName}}', customer.last_name);
    }

    if (personalized.message) {
      personalized.message = personalized.message
        .replace('{{name}}', customer.first_name)
        .replace('{{firstName}}', customer.first_name)
        .replace('{{lastName}}', customer.last_name);

      if (type === 'birthday' && customer.age) {
        personalized.message = personalized.message.replace('{{age}}', customer.age);
      }
      
      if (type === 'anniversary' && customer.years) {
        personalized.message = personalized.message.replace('{{years}}', customer.years);
      }
    }

    return personalized;
  }

  /**
   * Execute delivery through configured channels
   */
  private async executeDelivery(historyId: number, customer: any, content: any, template: any): Promise<void> {
    try {
      // Log execution step
      await pool.query(`
        INSERT INTO app.autocampaign_execution_logs (
          organization_id, autocampaign_history_id, execution_step, step_status, step_details
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        customer.organization_id || 'unknown',
        historyId,
        'delivery_execution',
        'started',
        JSON.stringify({ customer_id: customer.id, channels: template.channel_template?.channels || ['email'] })
      ]);

      // Simulate delivery through different channels
      const channels = template.channel_template?.channels || ['email'];
      
      for (const channel of channels) {
        await this.deliverToChannel(channel, customer, content);
      }

      // Log completion
      await pool.query(`
        INSERT INTO app.autocampaign_execution_logs (
          organization_id, autocampaign_history_id, execution_step, step_status, step_details
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        customer.organization_id || 'unknown',
        historyId,
        'delivery_execution',
        'completed',
        JSON.stringify({ channels_delivered: channels.length })
      ]);

    } catch (error) {
      console.error(`❌ Error executing delivery for history ${historyId}:`, error);
      
      // Log error
      await pool.query(`
        INSERT INTO app.autocampaign_execution_logs (
          organization_id, autocampaign_history_id, execution_step, step_status, error_message
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        customer.organization_id || 'unknown',
        historyId,
        'delivery_execution',
        'failed',
        (error as Error).message
      ]);
    }
  }

  /**
   * Deliver content through a specific channel
   */
  private async deliverToChannel(channel: string, customer: any, content: any): Promise<void> {
    switch (channel) {
      case 'email':
        console.log(`📧 Email sent to ${customer.email}: ${content.subject}`);
        // TODO: Integrate with actual email service
        break;
      case 'sms':
        console.log(`📱 SMS sent to ${customer.phone}: ${content.message}`);
        // TODO: Integrate with actual SMS service
        break;
      case 'whatsapp':
        console.log(`💬 WhatsApp sent to ${customer.phone}: ${content.message}`);
        // TODO: Integrate with actual WhatsApp service
        break;
      default:
        console.log(`❓ Unknown channel: ${channel}`);
    }
  }

  /**
   * Get upcoming birthdays and anniversaries for the next 30 days
   */
  public async getUpcomingEvents(organizationId: string, days: number = 30): Promise<any> {
    try {
      const events = await pool.query(`
        SELECT 
          'birthday' as event_type,
          id, first_name, last_name, email, phone, birth_date,
          EXTRACT(DAY FROM birth_date) as event_day,
          EXTRACT(MONTH FROM birth_date) as event_month,
          EXTRACT(YEAR FROM AGE(birth_date)) as age
        FROM app.customers
        WHERE organization_id = $1 
          AND birth_date IS NOT NULL
          AND birth_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM birth_date)) 
              BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '${days} days'
        
        UNION ALL
        
        SELECT 
          'anniversary' as event_type,
          id, first_name, last_name, email, phone, anniversary_date,
          EXTRACT(DAY FROM anniversary_date) as event_day,
          EXTRACT(MONTH FROM anniversary_date) as event_month,
          EXTRACT(YEAR FROM AGE(anniversary_date)) as years
        FROM app.customers
        WHERE organization_id = $1 
          AND anniversary_date IS NOT NULL
          AND anniversary_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM anniversary_date)) 
              BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '${days} days'
        
        ORDER BY event_type, event_month, event_day
      `, [organizationId]);

      return events.rows;
    } catch (error) {
      console.error('❌ Error fetching upcoming events:', error);
      return [];
    }
  }
}

export default BirthdayAnniversaryAutoCampaignService;
