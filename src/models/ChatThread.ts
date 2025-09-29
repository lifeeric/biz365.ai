import { pool } from '../db/database';

// Chat thread status
export enum ChatThreadStatus {
  UNREAD = 'unread',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  ARCHIVED = 'archived'
}

// Chat thread priority
export enum ChatThreadPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent'
}

// Customer consent status
export enum ConsentStatus {
  OPTED_IN = 'opted_in',
  OPTED_OUT = 'opted_out',
  PENDING = 'pending'
}

// Interface for chat thread attributes
export interface ChatThreadAttributes {
  id: string;
  organizationId: string;
  customerId: string;
  customer: {
    id: string;
    name: string;
    phone: string;
    email?: string;
    avatar?: string;
    status: 'online' | 'away' | 'offline';
    lastSeen?: Date;
    timezone?: string;
    language?: string;
  };
  
  // Thread metadata
  status: ChatThreadStatus;
  priority: ChatThreadPriority;
  assignedTo?: string;
  assignedAgent?: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  
  // Customer consent
  consent: {
    status: ConsentStatus;
    source: 'website' | 'sms' | 'whatsapp' | 'email' | 'manual';
    timestamp: Date;
    optInMessage?: string;
    optOutMessage?: string;
  };
  
  // Thread analytics
  metadata: {
    firstResponseTime?: number; // in seconds
    resolutionTime?: number; // in seconds
    messageCount: number;
    lastMessageAt: Date;
    createdAt: Date;
    updatedAt: Date;
  };
  
  // Tags and categorization
  tags: string[];
  category?: string;
  
  // Thread settings
  settings: {
    autoAssign: boolean;
    notifications: boolean;
    priority: ChatThreadPriority;
    customFields: Record<string, any>;
  };
  
  // Audit fields
  createdAt: Date;
  updatedAt: Date;
}

// Interface for chat thread creation
export interface ChatThreadCreationAttributes {
  id?: string;
  organizationId: string;
  customerId: string;
  customer: any;
  status?: ChatThreadStatus;
  priority?: ChatThreadPriority;
  assignedTo?: string;
  consent: any;
  tags?: string[];
  category?: string;
  settings?: any;
}

export class ChatThread {
  // Create a new chat thread
  static async create(data: ChatThreadCreationAttributes): Promise<ChatThreadAttributes> {
    const query = `
      INSERT INTO chat_threads (
        id, organization_id, customer_id, customer, status, priority,
        assigned_to, consent, tags, category, settings, metadata,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()
      ) RETURNING *
    `;
    
    const values = [
      data.id || crypto.randomUUID(),
      data.organizationId,
      data.customerId,
      JSON.stringify(data.customer),
      data.status || ChatThreadStatus.UNREAD,
      data.priority || ChatThreadPriority.NORMAL,
      data.assignedTo,
      JSON.stringify(data.consent),
      JSON.stringify(data.tags || []),
      data.category,
      JSON.stringify(data.settings || {}),
      JSON.stringify({
        messageCount: 0,
        lastMessageAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      })
    ];
    
    const result = await pool.query(query, values);
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Find chat thread by ID and organization
  static async findOne(where: { id: string; organizationId?: string }): Promise<ChatThreadAttributes | null> {
    let query = `SELECT * FROM chat_threads WHERE id = $1`;
    const values: any[] = [where.id];
    let paramCount = 1;

    if (where.organizationId) {
      paramCount++;
      query += ` AND organization_id = $${paramCount}`;
      values.push(where.organizationId);
    }
    
    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Find chat thread by customer phone
  static async findByCustomerPhone(organizationId: string, phone: string): Promise<ChatThreadAttributes | null> {
    const query = `
      SELECT * FROM chat_threads 
      WHERE organization_id = $1 
      AND customer->>'phone' = $2
      ORDER BY created_at DESC 
      LIMIT 1
    `;
    
    const result = await pool.query(query, [organizationId, phone]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Find all chat threads with filters
  static async findAll(filters: {
    organizationId: string;
    status?: ChatThreadStatus;
    priority?: ChatThreadPriority;
    assignedTo?: string;
    tags?: string[];
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ threads: ChatThreadAttributes[]; total: number }> {
    let query = 'SELECT * FROM chat_threads WHERE organization_id = $1';
    let countQuery = 'SELECT COUNT(*) FROM chat_threads WHERE organization_id = $1';
    const values: any[] = [filters.organizationId];
    let paramCount = 1;

    // Add filters
    if (filters.status) {
      paramCount++;
      query += ` AND status = $${paramCount}`;
      countQuery += ` AND status = $${paramCount}`;
      values.push(filters.status);
    }

    if (filters.priority) {
      paramCount++;
      query += ` AND priority = $${paramCount}`;
      countQuery += ` AND priority = $${paramCount}`;
      values.push(filters.priority);
    }

    if (filters.assignedTo) {
      paramCount++;
      query += ` AND assigned_to = $${paramCount}`;
      countQuery += ` AND assigned_to = $${paramCount}`;
      values.push(filters.assignedTo);
    }

    if (filters.tags && filters.tags.length > 0) {
      paramCount++;
      query += ` AND tags ?| $${paramCount}`;
      countQuery += ` AND tags ?| $${paramCount}`;
      values.push(filters.tags);
    }

    if (filters.search) {
      paramCount++;
      const searchTerm = `%${filters.search.toLowerCase()}%`;
      query += ` AND (
        LOWER(customer->>'name') LIKE $${paramCount} OR 
        LOWER(customer->>'phone') LIKE $${paramCount} OR
        LOWER(customer->>'email') LIKE $${paramCount}
      )`;
      countQuery += ` AND (
        LOWER(customer->>'name') LIKE $${paramCount} OR 
        LOWER(customer->>'phone') LIKE $${paramCount} OR
        LOWER(customer->>'email') LIKE $${paramCount}
      )`;
      values.push(searchTerm);
    }

    // Order by last message time
    query += ' ORDER BY metadata->\'lastMessageAt\' DESC';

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

    const [threadsResult, countResult] = await Promise.all([
      pool.query(query, values),
      pool.query(countQuery, values.slice(0, paramCount - (filters.limit ? 1 : 0) - (filters.offset ? 1 : 0)))
    ]);

    return {
      threads: threadsResult.rows.map(row => this.mapRowToChatThread(row)),
      total: parseInt(countResult.rows[0].count, 10)
    };
  }

  // Update chat thread
  static async update(id: string, organizationId: string, data: Partial<ChatThreadAttributes>): Promise<ChatThreadAttributes | null> {
    const fields: string[] = [];
    const values: any[] = [organizationId, id];
    let paramCount = 2;

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && key !== 'id') {
        paramCount++;
        const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        fields.push(`${dbKey} = $${paramCount}`);
        
        if (typeof value === 'object' && value !== null) {
          values.push(JSON.stringify(value));
        } else {
          values.push(value);
        }
      }
    });

    if (fields.length === 0) {
      return await this.findOne({ id, organizationId });
    }

    paramCount++;
    fields.push(`updated_at = NOW()`);
    
    const query = `
      UPDATE chat_threads 
      SET ${fields.join(', ')}
      WHERE organization_id = $1 AND id = $2
      RETURNING *
    `;

    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Delete chat thread
  static async destroy(id: string, organizationId: string): Promise<boolean> {
    const query = `DELETE FROM chat_threads WHERE id = $1 AND organization_id = $2`;
    
    const result = await pool.query(query, [id, organizationId]);
    return (result.rowCount || 0) > 0;
  }

  // Assign thread to agent
  static async assignToAgent(id: string, organizationId: string, agentId: string): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET assigned_to = $3, status = $4, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, agentId, ChatThreadStatus.IN_PROGRESS]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Update thread status
  static async updateStatus(id: string, organizationId: string, status: ChatThreadStatus): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET status = $3, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, status]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Update thread priority
  static async updatePriority(id: string, organizationId: string, priority: ChatThreadPriority): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET priority = $3, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, priority]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Add tag to thread
  static async addTag(id: string, organizationId: string, tag: string): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET tags = tags || $3, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, JSON.stringify([tag])]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Remove tag from thread
  static async removeTag(id: string, organizationId: string, tag: string): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET tags = array_remove(tags, $3), updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, tag]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Archive thread
  static async archive(id: string, organizationId: string): Promise<ChatThreadAttributes | null> {
    return await this.updateStatus(id, organizationId, ChatThreadStatus.ARCHIVED);
  }

  // Unarchive thread
  static async unarchive(id: string, organizationId: string): Promise<ChatThreadAttributes | null> {
    return await this.updateStatus(id, organizationId, ChatThreadStatus.RESOLVED);
  }

  // Update customer consent
  static async updateConsent(id: string, organizationId: string, consent: any): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET consent = $3, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, JSON.stringify(consent)]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Update thread metadata
  static async updateMetadata(id: string, organizationId: string, metadata: any): Promise<ChatThreadAttributes | null> {
    const query = `
      UPDATE chat_threads 
      SET metadata = $3, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;
    
    const result = await pool.query(query, [id, organizationId, JSON.stringify(metadata)]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToChatThread(result.rows[0]);
  }

  // Get thread analytics
  static async getThreadAnalytics(organizationId: string, filters: any = {}): Promise<any> {
    const query = `
      SELECT 
        COUNT(*) as total_threads,
        COUNT(*) FILTER (WHERE status = 'unread') as unread_threads,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress_threads,
        COUNT(*) FILTER (WHERE status = 'resolved') as resolved_threads,
        COUNT(*) FILTER (WHERE status = 'archived') as archived_threads,
        AVG((metadata->>'firstResponseTime')::numeric) as avg_first_response_time,
        AVG((metadata->>'resolutionTime')::numeric) as avg_resolution_time,
        COUNT(*) FILTER (WHERE priority = 'high') as high_priority_threads,
        COUNT(*) FILTER (WHERE priority = 'urgent') as urgent_threads
      FROM chat_threads 
      WHERE organization_id = $1
    `;
    
    const result = await pool.query(query, [organizationId]);
    return result.rows[0];
  }

  // Map database row to chat thread object
  private static mapRowToChatThread(row: any): ChatThreadAttributes {
    return {
      id: row.id,
      organizationId: row.organization_id,
      customerId: row.customer_id,
      customer: row.customer,
      status: row.status,
      priority: row.priority,
      assignedTo: row.assigned_to,
      assignedAgent: row.assigned_agent,
      consent: row.consent,
      metadata: row.metadata,
      tags: row.tags,
      category: row.category,
      settings: row.settings,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Static helper methods
  static canBeAssigned(thread: ChatThreadAttributes): boolean {
    return thread.status !== ChatThreadStatus.ARCHIVED;
  }

  static canBeResolved(thread: ChatThreadAttributes): boolean {
    return thread.status === ChatThreadStatus.IN_PROGRESS || thread.status === ChatThreadStatus.UNREAD;
  }

  static canBeArchived(thread: ChatThreadAttributes): boolean {
    return thread.status === ChatThreadStatus.RESOLVED;
  }

  static canBeUnarchived(thread: ChatThreadAttributes): boolean {
    return thread.status === ChatThreadStatus.ARCHIVED;
  }

  static getStatusDisplayName(status: ChatThreadStatus): string {
    switch (status) {
      case ChatThreadStatus.UNREAD:
        return 'Unread';
      case ChatThreadStatus.IN_PROGRESS:
        return 'In Progress';
      case ChatThreadStatus.RESOLVED:
        return 'Resolved';
      case ChatThreadStatus.ARCHIVED:
        return 'Archived';
      default:
        return 'Unknown';
    }
  }

  static getPriorityDisplayName(priority: ChatThreadPriority): string {
    switch (priority) {
      case ChatThreadPriority.LOW:
        return 'Low';
      case ChatThreadPriority.NORMAL:
        return 'Normal';
      case ChatThreadPriority.HIGH:
        return 'High';
      case ChatThreadPriority.URGENT:
        return 'Urgent';
      default:
        return 'Normal';
    }
  }

  static getConsentStatusDisplayName(status: ConsentStatus): string {
    switch (status) {
      case ConsentStatus.OPTED_IN:
        return 'Opted In';
      case ConsentStatus.OPTED_OUT:
        return 'Opted Out';
      case ConsentStatus.PENDING:
        return 'Pending';
      default:
        return 'Unknown';
    }
  }
}

export default ChatThread;
