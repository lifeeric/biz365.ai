import { pool } from '../db/database';

// Message types
export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  DOCUMENT = 'document',
  AUDIO = 'audio',
  VIDEO = 'video',
  LOCATION = 'location',
  CONTACT = 'contact',
  STICKER = 'sticker',
  TEMPLATE = 'template',
  INTERACTIVE = 'interactive'
}

// Message status
export enum MessageStatus {
  SENDING = 'sending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed'
}

// Message direction
export enum MessageDirection {
  INBOUND = 'inbound',
  OUTBOUND = 'outbound'
}

// Interface for chat message attributes
export interface ChatMessageAttributes {
  id: string;
  threadId: string;
  organizationId: string;
  customerId: string;
  
  // Message content
  type: MessageType;
  direction: MessageDirection;
  content: {
    text?: string;
    media?: {
      url: string;
      filename?: string;
      mimeType: string;
      size?: number;
      thumbnail?: string;
    };
    location?: {
      latitude: number;
      longitude: number;
      name?: string;
      address?: string;
    };
    contact?: {
      name: string;
      phone: string;
      email?: string;
    };
    template?: {
      name: string;
      language: string;
      variables: Record<string, any>;
    };
    interactive?: {
      type: 'button' | 'list' | 'flow';
      data: any;
    };
  };
  
  // Message metadata
  status: MessageStatus;
  whatsappMessageId?: string;
  senderId?: string; // Agent ID for outbound messages
  recipientId?: string; // Customer ID for outbound messages
  
  // Timing
  timestamp: Date;
  deliveredAt?: Date;
  readAt?: Date;
  
  // Message context
  replyToMessageId?: string;
  forwardedFromMessageId?: string;
  
  // Analytics
  analytics: {
    deliveryTime?: number; // milliseconds
    readTime?: number; // milliseconds
    responseTime?: number; // milliseconds (for customer replies)
  };
  
  // Error handling
  error?: {
    code: string;
    message: string;
    timestamp: Date;
  };
  
  // Audit fields
  createdAt: Date;
  updatedAt: Date;
}

// Interface for chat message creation
export interface ChatMessageCreationAttributes {
  id?: string;
  threadId: string;
  organizationId: string;
  customerId: string;
  type: MessageType;
  direction: MessageDirection;
  content: any;
  status?: MessageStatus;
  whatsappMessageId?: string;
  senderId?: string;
  recipientId?: string;
  timestamp?: Date;
  replyToMessageId?: string;
  forwardedFromMessageId?: string;
  analytics?: any;
  error?: any;
}

export class ChatMessage {
  // Create a new chat message
  static async create(data: ChatMessageCreationAttributes): Promise<ChatMessageAttributes> {
    const query = `
      INSERT INTO chat_messages (
        id, thread_id, organization_id, customer_id, type, direction,
        content, status, whatsapp_message_id, sender_id, recipient_id,
        timestamp, reply_to_message_id, forwarded_from_message_id,
        analytics, error, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW()
      ) RETURNING *
    `;
    
    const values = [
      data.id || crypto.randomUUID(),
      data.threadId,
      data.organizationId,
      data.customerId,
      data.type,
      data.direction,
      JSON.stringify(data.content),
      data.status || MessageStatus.SENDING,
      data.whatsappMessageId,
      data.senderId,
      data.recipientId,
      data.timestamp || new Date(),
      data.replyToMessageId,
      data.forwardedFromMessageId,
      JSON.stringify(data.analytics || {}),
      JSON.stringify(data.error || null)
    ];
    
    const result = await pool.query(query, values);
    return this.mapRowToChatMessage(result.rows[0]);
  }

  // Find message by ID
  static async findOne(id: string, organizationId?: string): Promise<ChatMessageAttributes | null> {
    let query = `SELECT * FROM chat_messages WHERE id = $1`;
    const values: any[] = [id];
    let paramCount = 1;

    if (organizationId) {
      paramCount++;
      query += ` AND organization_id = $${paramCount}`;
      values.push(organizationId);
    }
    
    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatMessage(result.rows[0]);
  }

  // Find messages by thread ID
  static async findByThreadId(threadId: string, organizationId: string, pagination: {
    limit?: number;
    offset?: number;
    before?: Date;
    after?: Date;
  } = {}): Promise<{ messages: ChatMessageAttributes[]; total: number }> {
    let query = `
      SELECT * FROM chat_messages 
      WHERE thread_id = $1 AND organization_id = $2
    `;
    let countQuery = `
      SELECT COUNT(*) FROM chat_messages 
      WHERE thread_id = $1 AND organization_id = $2
    `;
    
    const values: any[] = [threadId, organizationId];
    let paramCount = 2;

    // Add time filters
    if (pagination.before) {
      paramCount++;
      query += ` AND timestamp < $${paramCount}`;
      countQuery += ` AND timestamp < $${paramCount}`;
      values.push(pagination.before);
    }

    if (pagination.after) {
      paramCount++;
      query += ` AND timestamp > $${paramCount}`;
      countQuery += ` AND timestamp > $${paramCount}`;
      values.push(pagination.after);
    }

    // Order by timestamp
    query += ' ORDER BY timestamp ASC';

    // Add pagination
    if (pagination.limit) {
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      values.push(pagination.limit);
    }

    if (pagination.offset) {
      paramCount++;
      query += ` OFFSET $${paramCount}`;
      values.push(pagination.offset);
    }

    const [messagesResult, countResult] = await Promise.all([
      pool.query(query, values),
      pool.query(countQuery, values.slice(0, paramCount - (pagination.limit ? 1 : 0) - (pagination.offset ? 1 : 0)))
    ]);

    return {
      messages: messagesResult.rows.map(row => this.mapRowToChatMessage(row)),
      total: parseInt(countResult.rows[0].count, 10)
    };
  }

  // Find messages by WhatsApp message ID
  static async findByWhatsAppMessageId(whatsappMessageId: string): Promise<ChatMessageAttributes | null> {
    const query = `SELECT * FROM chat_messages WHERE whatsapp_message_id = $1`;
    
    const result = await pool.query(query, [whatsappMessageId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatMessage(result.rows[0]);
  }

  // Update message status
  static async updateStatus(id: string, organizationId: string, status: MessageStatus, additionalData: {
    deliveredAt?: Date;
    readAt?: Date;
    error?: any;
    analytics?: any;
  } = {}): Promise<ChatMessageAttributes | null> {
    const fields: string[] = ['status = $3'];
    const values: any[] = [id, organizationId, status];
    let paramCount = 3;

    if (additionalData.deliveredAt) {
      paramCount++;
      fields.push(`delivered_at = $${paramCount}`);
      values.push(additionalData.deliveredAt);
    }

    if (additionalData.readAt) {
      paramCount++;
      fields.push(`read_at = $${paramCount}`);
      values.push(additionalData.readAt);
    }

    if (additionalData.error) {
      paramCount++;
      fields.push(`error = $${paramCount}`);
      values.push(JSON.stringify(additionalData.error));
    }

    if (additionalData.analytics) {
      paramCount++;
      fields.push(`analytics = $${paramCount}`);
      values.push(JSON.stringify(additionalData.analytics));
    }

    fields.push('updated_at = NOW()');
    
    const query = `
      UPDATE chat_messages 
      SET ${fields.join(', ')}
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;

    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatMessage(result.rows[0]);
  }

  // Mark message as read
  static async markAsRead(id: string, organizationId: string, readAt: Date = new Date()): Promise<ChatMessageAttributes | null> {
    return await this.updateStatus(id, organizationId, MessageStatus.READ, { readAt });
  }

  // Mark message as delivered
  static async markAsDelivered(id: string, organizationId: string, deliveredAt: Date = new Date()): Promise<ChatMessageAttributes | null> {
    return await this.updateStatus(id, organizationId, MessageStatus.DELIVERED, { deliveredAt });
  }

  // Mark message as failed
  static async markAsFailed(id: string, organizationId: string, error: any): Promise<ChatMessageAttributes | null> {
    return await this.updateStatus(id, organizationId, MessageStatus.FAILED, { error });
  }

  // Get unread message count for a thread
  static async getUnreadCount(threadId: string, organizationId: string, customerId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) 
      FROM chat_messages 
      WHERE thread_id = $1 
        AND organization_id = $2 
        AND customer_id = $3 
        AND direction = 'outbound' 
        AND status != 'read'
    `;
    
    const result = await pool.query(query, [threadId, organizationId, customerId]);
    return parseInt(result.rows[0].count, 10);
  }

  // Get last message for a thread
  static async getLastMessage(threadId: string, organizationId: string): Promise<ChatMessageAttributes | null> {
    const query = `
      SELECT * FROM chat_messages 
      WHERE thread_id = $1 AND organization_id = $2
      ORDER BY timestamp DESC 
      LIMIT 1
    `;
    
    const result = await pool.query(query, [threadId, organizationId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatMessage(result.rows[0]);
  }

  // Get message analytics for a thread
  static async getThreadAnalytics(threadId: string, organizationId: string): Promise<any> {
    const query = `
      SELECT 
        COUNT(*) as total_messages,
        COUNT(*) FILTER (WHERE direction = 'inbound') as inbound_messages,
        COUNT(*) FILTER (WHERE direction = 'outbound') as outbound_messages,
        COUNT(*) FILTER (WHERE status = 'read') as read_messages,
        COUNT(*) FILTER (WHERE status = 'delivered') as delivered_messages,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_messages,
        AVG(analytics->>'responseTime') as avg_response_time,
        MIN(timestamp) as first_message_at,
        MAX(timestamp) as last_message_at
      FROM chat_messages 
      WHERE thread_id = $1 AND organization_id = $2
    `;
    
    const result = await pool.query(query, [threadId, organizationId]);
    return result.rows[0];
  }

  // Search messages
  static async searchMessages(organizationId: string, searchTerm: string, filters: {
    threadId?: string;
    customerId?: string;
    type?: MessageType;
    direction?: MessageDirection;
    dateRange?: { start: Date; end: Date };
    limit?: number;
    offset?: number;
  } = {}): Promise<{ messages: ChatMessageAttributes[]; total: number }> {
    let query = `
      SELECT * FROM chat_messages 
      WHERE organization_id = $1 
        AND (
          content->>'text' ILIKE $2 OR 
          customer_id ILIKE $2 OR
          thread_id ILIKE $2
        )
    `;
    let countQuery = `
      SELECT COUNT(*) FROM chat_messages 
      WHERE organization_id = $1 
        AND (
          content->>'text' ILIKE $2 OR 
          customer_id ILIKE $2 OR
          thread_id ILIKE $2
        )
    `;
    
    const values: any[] = [organizationId, `%${searchTerm}%`];
    let paramCount = 2;

    // Add filters
    if (filters.threadId) {
      paramCount++;
      query += ` AND thread_id = $${paramCount}`;
      countQuery += ` AND thread_id = $${paramCount}`;
      values.push(filters.threadId);
    }

    if (filters.customerId) {
      paramCount++;
      query += ` AND customer_id = $${paramCount}`;
      countQuery += ` AND customer_id = $${paramCount}`;
      values.push(filters.customerId);
    }

    if (filters.type) {
      paramCount++;
      query += ` AND type = $${paramCount}`;
      countQuery += ` AND type = $${paramCount}`;
      values.push(filters.type);
    }

    if (filters.direction) {
      paramCount++;
      query += ` AND direction = $${paramCount}`;
      countQuery += ` AND direction = $${paramCount}`;
      values.push(filters.direction);
    }

    if (filters.dateRange) {
      paramCount++;
      query += ` AND timestamp >= $${paramCount}`;
      countQuery += ` AND timestamp >= $${paramCount}`;
      values.push(filters.dateRange.start);
      
      paramCount++;
      query += ` AND timestamp <= $${paramCount}`;
      countQuery += ` AND timestamp <= $${paramCount}`;
      values.push(filters.dateRange.end);
    }

    // Order by timestamp
    query += ' ORDER BY timestamp DESC';

    // Add pagination
    if (filters.limit) {
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      values.push(filters.limit);
    }

    if (filters.offset) {
      paramCount++;
      query += ` OFFSET $${paramCount}`;
      values.push(filters.offset);
    }

    const [messagesResult, countResult] = await Promise.all([
      pool.query(query, values),
      pool.query(countQuery, values.slice(0, paramCount - (filters.limit ? 1 : 0) - (filters.offset ? 1 : 0)))
    ]);

    return {
      messages: messagesResult.rows.map(row => this.mapRowToChatMessage(row)),
      total: parseInt(countResult.rows[0].count, 10)
    };
  }

  // Delete message
  static async destroy(id: string, organizationId: string): Promise<boolean> {
    const query = `DELETE FROM chat_messages WHERE id = $1 AND organization_id = $2`;
    
    const result = await pool.query(query, [id, organizationId]);
    return (result.rowCount || 0) > 0;
  }

  // Map database row to chat message object
  private static mapRowToChatMessage(row: any): ChatMessageAttributes {
    return {
      id: row.id,
      threadId: row.thread_id,
      organizationId: row.organization_id,
      customerId: row.customer_id,
      type: row.type,
      direction: row.direction,
      content: row.content,
      status: row.status,
      whatsappMessageId: row.whatsapp_message_id,
      senderId: row.sender_id,
      recipientId: row.recipient_id,
      timestamp: row.timestamp,
      deliveredAt: row.delivered_at,
      readAt: row.read_at,
      replyToMessageId: row.reply_to_message_id,
      forwardedFromMessageId: row.forwarded_from_message_id,
      analytics: row.analytics,
      error: row.error,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Static helper methods
  static getMessageTypeDisplayName(type: MessageType): string {
    switch (type) {
      case MessageType.TEXT:
        return 'Text';
      case MessageType.IMAGE:
        return 'Image';
      case MessageType.DOCUMENT:
        return 'Document';
      case MessageType.AUDIO:
        return 'Audio';
      case MessageType.VIDEO:
        return 'Video';
      case MessageType.LOCATION:
        return 'Location';
      case MessageType.CONTACT:
        return 'Contact';
      case MessageType.STICKER:
        return 'Sticker';
      case MessageType.TEMPLATE:
        return 'Template';
      case MessageType.INTERACTIVE:
        return 'Interactive';
      default:
        return 'Unknown';
    }
  }

  static getMessageStatusDisplayName(status: MessageStatus): string {
    switch (status) {
      case MessageStatus.SENDING:
        return 'Sending';
      case MessageStatus.SENT:
        return 'Sent';
      case MessageStatus.DELIVERED:
        return 'Delivered';
      case MessageStatus.READ:
        return 'Read';
      case MessageStatus.FAILED:
        return 'Failed';
      default:
        return 'Unknown';
    }
  }

  static getMessageDirectionDisplayName(direction: MessageDirection): string {
    switch (direction) {
      case MessageDirection.INBOUND:
        return 'Inbound';
      case MessageDirection.OUTBOUND:
        return 'Outbound';
      default:
        return 'Unknown';
    }
  }

  static canBeEdited(message: ChatMessageAttributes): boolean {
    return message.direction === MessageDirection.OUTBOUND && 
           message.status === MessageStatus.SENDING;
  }

  static canBeDeleted(message: ChatMessageAttributes): boolean {
    return message.direction === MessageDirection.OUTBOUND && 
           (message.status === MessageStatus.SENDING || message.status === MessageStatus.FAILED);
  }

  static calculateResponseTime(customerMessage: ChatMessageAttributes, agentMessage: ChatMessageAttributes): number {
    if (customerMessage.direction !== MessageDirection.INBOUND || 
        agentMessage.direction !== MessageDirection.OUTBOUND) {
      return 0;
    }

    return agentMessage.timestamp.getTime() - customerMessage.timestamp.getTime();
  }
}

export default ChatMessage;
