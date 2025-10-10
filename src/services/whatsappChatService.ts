/**
 * WhatsApp Chat Service
 * Handles two-way WhatsApp messaging with consent management and templates
 */

import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';
import crypto from 'crypto';

interface ChatThread {
  id?: string;
  organizationId: string;
  customerId: string;
  customerPhone: string;
  customerName?: string;
  status?: string;
  assignedTo?: string;
  consentStatus?: string;
  consentSource?: string;
  tags?: string[];
}

interface ChatMessage {
  id?: string;
  organizationId: string;
  threadId: string;
  senderType: 'customer' | 'agent' | 'system' | 'template';
  senderId?: string;
  content: string;
  messageType?: string;
  mediaUrl?: string;
  templateId?: string;
  templateVariables?: any;
}

interface WhatsAppTemplate {
  id?: string;
  organizationId: string;
  whatsappAccountId?: string;
  name: string;
  category: string;
  language?: string;
  content: string;
  variables?: string[];
  headerText?: string;
  footerText?: string;
  buttons?: any[];
  status?: string;
  createdBy?: string;
  autoCreateCampaignTemplate?: boolean;
}

export class WhatsAppChatService {
  /**
   * Create or get existing chat thread
   */
  static async getOrCreateThread(data: {
    organizationId: string;
    customerId: string;
    customerPhone: string;
    customerName?: string;
  }): Promise<any> {
    // Check if thread exists
    const existingThread = await pool.query(
      'SELECT * FROM app.chat_threads WHERE organization_id = $1 AND customer_id = $2 ORDER BY created_at DESC LIMIT 1',
      [data.organizationId, data.customerId]
    );

    if (existingThread.rows.length > 0) {
      return existingThread.rows[0];
    }

    // Create new thread
    const query = `
      INSERT INTO app.chat_threads (
        organization_id, customer_id, customer_phone, customer_name,
        status, session_active, session_expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW() + INTERVAL '24 hours')
      RETURNING *
    `;

    const result = await pool.query(query, [
      data.organizationId,
      data.customerId,
      data.customerPhone,
      data.customerName || null,
      'unread',
      true
    ]);

    return result.rows[0];
  }

  /**
   * Get all threads for an organization
   */
  static async getThreads(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        ct.*,
        c.first_name,
        c.last_name,
        c.email,
        u.first_name as assigned_first_name,
        u.last_name as assigned_last_name,
        (
          SELECT content 
          FROM app.chat_messages 
          WHERE thread_id = ct.id 
          ORDER BY created_at DESC 
          LIMIT 1
        ) as last_message_content,
        (
          SELECT created_at 
          FROM app.chat_messages 
          WHERE thread_id = ct.id 
          ORDER BY created_at DESC 
          LIMIT 1
        ) as last_message_time
      FROM app.chat_threads ct
      JOIN app.customers c ON ct.customer_id = c.id
      LEFT JOIN app.users u ON ct.assigned_to = u.id
      WHERE ct.organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (filters?.status) {
      query += ` AND ct.status = $${values.length + 1}`;
      values.push(filters.status);
    }

    if (filters?.assignedTo) {
      query += ` AND ct.assigned_to = $${values.length + 1}`;
      values.push(filters.assignedTo);
    }

    if (filters?.consentStatus) {
      query += ` AND ct.consent_status = $${values.length + 1}`;
      values.push(filters.consentStatus);
    }

    if (filters?.search) {
      query += ` AND (ct.customer_name ILIKE $${values.length + 1} OR ct.customer_phone LIKE $${values.length + 1})`;
      values.push(`%${filters.search}%`);
    }

    query += ` ORDER BY ct.last_message_at DESC`;

    if (filters?.limit) {
      query += ` LIMIT $${values.length + 1}`;
      values.push(filters.limit);
    }

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Get a single thread by ID
   */
  static async getThreadById(threadId: string, organizationId: string): Promise<any> {
    const query = `
      SELECT 
        ct.*,
        c.first_name,
        c.last_name,
        c.email,
        c.phone,
        c.created_at as customer_since
      FROM app.chat_threads ct
      JOIN app.customers c ON ct.customer_id = c.id
      WHERE ct.id = $1 AND ct.organization_id = $2
    `;

    const result = await pool.query(query, [threadId, organizationId]);
    return result.rows[0];
  }

  /**
   * Update thread
   */
  static async updateThread(
    threadId: string,
    organizationId: string,
    updates: Partial<ChatThread>
  ): Promise<any> {
    const allowedFields = ['status', 'assigned_to', 'priority', 'tags', 'consent_status', 'consent_source'];
    
    const setClause: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    Object.entries(updates).forEach(([key, value]) => {
      const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      if (allowedFields.includes(snakeKey)) {
        if (snakeKey === 'tags' && Array.isArray(value)) {
          setClause.push(`${snakeKey} = $${paramCount}`);
          values.push(value);
        } else {
          setClause.push(`${snakeKey} = $${paramCount}`);
          values.push(value);
        }
        paramCount++;
      }
    });

    if (setClause.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(threadId, organizationId);

    const query = `
      UPDATE app.chat_threads
      SET ${setClause.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount} AND organization_id = $${paramCount + 1}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Send a message
   */
  static async sendMessage(message: ChatMessage): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Check thread exists and get details
      const threadResult = await client.query(
        'SELECT * FROM app.chat_threads WHERE id = $1 AND organization_id = $2',
        [message.threadId, message.organizationId]
      );

      if (threadResult.rows.length === 0) {
        throw new Error('Chat thread not found');
      }

      const thread = threadResult.rows[0];

      // Check consent for outbound messages
      if (message.senderType === 'agent' || message.senderType === 'template') {
        if (thread.consent_status !== 'opted_in') {
          throw new Error('Customer has not opted in for WhatsApp messages');
        }

        // Check 24-hour session window
        if (!thread.session_active && message.senderType === 'agent') {
          throw new Error('24-hour session expired. Please use an approved template.');
        }
      }

      // Insert message
      const insertQuery = `
        INSERT INTO app.chat_messages (
          organization_id, thread_id, sender_type, sender_id,
          content, message_type, media_url, template_id,
          template_name, template_variables, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `;

      const messageResult = await client.query(insertQuery, [
        message.organizationId,
        message.threadId,
        message.senderType,
        message.senderId || null,
        message.content,
        message.messageType || 'text',
        message.mediaUrl || null,
        message.templateId || null,
        null, // template_name
        message.templateVariables ? JSON.stringify(message.templateVariables) : null,
        'sent'
      ]);

      // Update thread
      await client.query(`
        UPDATE app.chat_threads
        SET last_message_at = NOW(),
            message_count = message_count + 1,
            session_expires_at = NOW() + INTERVAL '24 hours',
            session_active = true,
            updated_at = NOW()
        WHERE id = $1
      `, [message.threadId]);

      // If customer message, increment unread
      if (message.senderType === 'customer') {
        await client.query(`
          UPDATE app.chat_threads
          SET unread_count = unread_count + 1
          WHERE id = $1
        `, [message.threadId]);
      }

      await client.query('COMMIT');

      return messageResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get messages for a thread
   */
  static async getMessages(threadId: string, organizationId: string, limit = 50): Promise<any[]> {
    const query = `
      SELECT 
        cm.*,
        u.first_name as sender_first_name,
        u.last_name as sender_last_name
      FROM app.chat_messages cm
      LEFT JOIN app.users u ON cm.sender_id = u.id
      WHERE cm.thread_id = $1 
        AND cm.organization_id = $2
      ORDER BY cm.created_at ASC
      LIMIT $3
    `;

    const result = await pool.query(query, [threadId, organizationId, limit]);
    return result.rows;
  }

  /**
   * Mark messages as read
   */
  static async markAsRead(threadId: string, organizationId: string): Promise<void> {
    await pool.query(`
      UPDATE app.chat_messages
      SET status = 'read', read_at = NOW()
      WHERE thread_id = $1 
        AND organization_id = $2
        AND sender_type = 'customer'
        AND status != 'read'
    `, [threadId, organizationId]);

    await pool.query(`
      UPDATE app.chat_threads
      SET unread_count = 0
      WHERE id = $1
    `, [threadId]);
  }

  /**
   * Create WhatsApp template (enhanced integration with campaign templates)
   */
  static async createTemplate(template: WhatsAppTemplate): Promise<any> {
    const query = `
      INSERT INTO app.whatsapp_templates (
        whatsapp_account_id, template_name, category, language, status, components
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    // Convert to your existing table structure
    const components = {
      header: template.headerText ? { text: template.headerText } : null,
      body: { text: template.content },
      footer: template.footerText ? { text: template.footerText } : null,
      buttons: template.buttons || []
    };

    const result = await pool.query(query, [
      template.whatsappAccountId || null, // Link to WhatsApp account
      template.name,
      template.category,
      template.language || 'en',
      template.status || 'pending',
      JSON.stringify(components)
    ]);

    // Auto-create campaign template if integration is enabled
    if (template.autoCreateCampaignTemplate) {
      await this.createCampaignTemplate(result.rows[0].id, template.organizationId, template);
    }

    return result.rows[0];
  }

  /**
   * Create campaign template for WhatsApp integration
   */
  static async createCampaignTemplate(whatsappTemplateId: string, organizationId: string, template: WhatsAppTemplate): Promise<any> {
    const query = `
      INSERT INTO app.campaign_templates (
        organization_id, template_type, template_name, title, description,
        whatsapp_content, is_active, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      RETURNING *
    `;

    const whatsappContent = {
      templateId: whatsappTemplateId,
      content: template.content,
      variables: template.variables || [],
      buttons: template.buttons || [],
      header: template.headerText,
      footer: template.footerText
    };

    const result = await pool.query(query, [
      organizationId,
      'whatsapp',
      template.name,
      template.name,
      `WhatsApp template: ${template.content.substring(0, 100)}...`,
      JSON.stringify(whatsappContent),
      template.status === 'approved'
    ]);

    return result.rows[0];
  }

  /**
   * Get templates with campaign integration
   */
  static async getTemplatesWithCampaigns(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        wt.*,
        ct.id as campaign_template_id,
        ct.template_name as campaign_name,
        ct.title as campaign_title,
        ct.is_active as campaign_active,
        COUNT(DISTINCT cm.id) as usage_count
      FROM app.whatsapp_templates wt
      LEFT JOIN app.campaign_templates ct ON ct.whatsapp_content->>'templateId' = wt.id::text
      LEFT JOIN app.chat_messages cm ON cm.template_id = wt.id
      WHERE wt.whatsapp_account_id IN (
        SELECT id FROM app.whatsapp_accounts WHERE organization_id = $1
      )
    `;

    const values: any[] = [organizationId];

    if (filters?.status) {
      query += ` AND wt.status = $${values.length + 1}`;
      values.push(filters.status);
    }

    if (filters?.category) {
      query += ` AND wt.category = $${values.length + 1}`;
      values.push(filters.category);
    }

    query += `
      GROUP BY wt.id, ct.id, ct.template_name, ct.title, ct.is_active
      ORDER BY wt.created_at DESC
    `;

    const result = await pool.query(query, values);
    
    return result.rows.map(row => {
      const components = row.components ? JSON.parse(row.components) : {};
      return {
        ...row,
        content: components.body?.text || '',
        headerText: components.header?.text || null,
        footerText: components.footer?.text || null,
        buttons: components.buttons || [],
        campaignIntegration: {
          campaignTemplateId: row.campaign_template_id,
          campaignName: row.campaign_name,
          campaignTitle: row.campaign_title,
          campaignActive: row.campaign_active
        }
      };
    });
  }

  /**
   * Get templates
   */
  static async getTemplates(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT * FROM app.whatsapp_templates
      WHERE organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (filters?.status) {
      query += ` AND status = $${values.length + 1}`;
      values.push(filters.status);
    }

    if (filters?.category) {
      query += ` AND category = $${values.length + 1}`;
      values.push(filters.category);
    }

    query += ` ORDER BY created_at DESC`;

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Create or update quick reply
   */
  static async saveQuickReply(
    organizationId: string,
    shortcut: string,
    content: string,
    category?: string
  ): Promise<any> {
    const query = `
      INSERT INTO app.quick_replies (organization_id, shortcut, content, category)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (organization_id, shortcut)
      DO UPDATE SET content = $3, category = $4, updated_at = NOW()
      RETURNING *
    `;

    const result = await pool.query(query, [organizationId, shortcut, content, category || null]);
    return result.rows[0];
  }

  /**
   * Get quick replies
   */
  static async getQuickReplies(organizationId: string): Promise<any[]> {
    const result = await pool.query(
      'SELECT * FROM app.quick_replies WHERE organization_id = $1 ORDER BY usage_count DESC',
      [organizationId]
    );
    return result.rows;
  }

  /**
   * Get analytics
   */
  static async getAnalytics(organizationId: string, dateRange?: { start: Date; end: Date }): Promise<any> {
    let query = `
      SELECT 
        COUNT(DISTINCT ct.id) as total_threads,
        COUNT(DISTINCT CASE WHEN ct.status = 'in_progress' THEN ct.id END) as active_threads,
        COUNT(DISTINCT cm.id) as total_messages,
        COUNT(DISTINCT CASE WHEN cm.sender_type = 'customer' THEN cm.id END) as inbound_messages,
        COUNT(DISTINCT CASE WHEN cm.sender_type = 'agent' THEN cm.id END) as outbound_messages,
        COUNT(DISTINCT CASE WHEN cm.sender_type = 'template' THEN cm.id END) as template_messages,
        AVG(EXTRACT(EPOCH FROM (
          SELECT MIN(cm2.created_at) - ct.first_message_at
          FROM app.chat_messages cm2
          WHERE cm2.thread_id = ct.id AND cm2.sender_type = 'agent'
        ))) as avg_first_response_seconds,
        COUNT(DISTINCT CASE WHEN ct.status = 'resolved' THEN ct.id END)::DECIMAL /
          NULLIF(COUNT(DISTINCT ct.id), 0) * 100 as resolution_rate
      FROM app.chat_threads ct
      LEFT JOIN app.chat_messages cm ON ct.id = cm.thread_id
      WHERE ct.organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (dateRange) {
      query += ` AND ct.created_at BETWEEN $2 AND $3`;
      values.push(dateRange.start, dateRange.end);
    }

    const result = await pool.query(query, values);
    const analytics = result.rows[0];

    // Format response time
    if (analytics.avg_first_response_seconds) {
      const minutes = Math.round(analytics.avg_first_response_seconds / 60);
      analytics.avg_first_response_time = minutes < 60 
        ? `${minutes} min` 
        : `${Math.round(minutes / 60)} hr`;
    } else {
      analytics.avg_first_response_time = 'N/A';
    }

    analytics.resolution_rate = analytics.resolution_rate 
      ? `${Math.round(analytics.resolution_rate)}%` 
      : '0%';

    return analytics;
  }

  /**
   * Update consent status
   */
  static async updateConsent(
    threadId: string,
    organizationId: string,
    consentStatus: 'opted_in' | 'opted_out',
    source: string
  ): Promise<any> {
    const query = `
      UPDATE app.chat_threads
      SET consent_status = $1,
          consent_source = $2,
          consent_timestamp = NOW(),
          updated_at = NOW()
      WHERE id = $3 AND organization_id = $4
      RETURNING *
    `;

    const result = await pool.query(query, [consentStatus, source, threadId, organizationId]);
    return result.rows[0];
  }

  /**
   * Export thread transcript
   */
  static async exportTranscript(threadId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT 
        cm.created_at,
        cm.sender_type,
        COALESCE(u.first_name || ' ' || u.last_name, ct.customer_name) as sender_name,
        cm.content,
        cm.message_type,
        cm.status
      FROM app.chat_messages cm
      JOIN app.chat_threads ct ON cm.thread_id = ct.id
      LEFT JOIN app.users u ON cm.sender_id = u.id
      WHERE cm.thread_id = $1 AND cm.organization_id = $2
      ORDER BY cm.created_at ASC
    `;

    const result = await pool.query(query, [threadId, organizationId]);
    return result.rows;
  }
}

export default WhatsAppChatService;

