import { pool } from '../db/database';

// Loyalty program types
export enum LoyaltyProgramType {
  CASHBACK = 'cashback',
  AMOUNT_SPENT = 'amount_spent',
  VISIT_MADE = 'visit_made'
}

// Loyalty program status
export enum LoyaltyProgramStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  PAUSED = 'paused'
}

// Interface for loyalty program attributes
export interface LoyaltyProgramAttributes {
  id: string;
  organizationId: string;
  name: string;
  subtitle: string;
  type: LoyaltyProgramType;
  subtype: string; // simple, advanced, points, visits
  
  // Theme configuration
  theme: {
    logo?: string;
    banner?: string;
    primaryColor: string;
    textColor: string;
    template: string;
  };
  
  // Reward stages
  rewards: Array<{
    id: number;
    name: string;
    minSpent: number;
    minVisits?: number;
    cashback?: number;
    pointsPerRs?: number;
    pointsPerVisit?: number;
    color: string;
    benefits?: string[];
  }>;
  
  // Cashback settings
  settings: {
    cashbackBranding: boolean;
    minPurchaseToRedeem: boolean;
    minPurchaseAmount: number;
    excludeManualDiscount: boolean;
    limitRedemptionOnBill: boolean;
    limitRedemptionOnBalance: boolean;
    cashbackIssueSettings: string;
  };
  
  // Bonus configuration
  bonus: {
    enabled: boolean;
    amount: number;
    profileFields: string[];
  };
  
  // Reminder and expiry settings
  reminders: {
    enabled: boolean;
    interval: number; // days
    expiry: boolean;
    expiryInterval: number; // months
  };
  
  // Communication settings
  communication: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
    fallbackToSms: boolean;
    customText: boolean;
  };
  
  // Message templates
  templates: {
    welcome: { sms?: string; email?: string; whatsapp?: string; };
    cashbackEarned: { sms?: string; email?: string; whatsapp?: string; };
    cashbackRedemption: { sms?: string; email?: string; whatsapp?: string; };
    cashbackReminder: { sms?: string; email?: string; whatsapp?: string; };
    cashbackExpiry: { sms?: string; email?: string; whatsapp?: string; };
    tierUpdate: { sms?: string; email?: string; whatsapp?: string; };
  };
  
  // Program status and metadata
  status: LoyaltyProgramStatus;
  isActive: boolean;
  
  // Analytics and metrics
  metrics: {
    totalCustomers: number;
    totalTransactions: number;
    totalRewardsGiven: number;
    totalCashbackGiven: number;
    averageOrderValue: number;
    customerRetentionRate: number;
    lastUpdated: Date;
  };
  
  // Audit fields
  createdAt: Date;
  updatedAt: Date;
}

// Interface for loyalty program creation
export interface LoyaltyProgramCreationAttributes {
  id?: string;
  organizationId: string;
  name: string;
  subtitle?: string;
  type: LoyaltyProgramType;
  subtype: string;
  theme: any;
  rewards: any[];
  settings: any;
  bonus: any;
  reminders: any;
  communication: any;
  templates: any;
  status?: LoyaltyProgramStatus;
  isActive?: boolean;
  metrics?: any;
}

export class LoyaltyProgram {
  // Create a new loyalty program
  static async create(data: LoyaltyProgramCreationAttributes): Promise<LoyaltyProgramAttributes> {
    const query = `
      INSERT INTO loyalty_programs (
        id, organization_id, name, subtitle, type, subtype, theme, rewards,
        settings, bonus, reminders, communication, templates, status,
        is_active, metrics, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW()
      ) RETURNING *
    `;
    
    const values = [
      data.id || crypto.randomUUID(),
      data.organizationId,
      data.name,
      data.subtitle,
      data.type,
      data.subtype,
      JSON.stringify(data.theme),
      JSON.stringify(data.rewards),
      JSON.stringify(data.settings),
      JSON.stringify(data.bonus),
      JSON.stringify(data.reminders),
      JSON.stringify(data.communication),
      JSON.stringify(data.templates),
      data.status || LoyaltyProgramStatus.DRAFT,
      data.isActive || false,
      JSON.stringify(data.metrics || {
        totalCustomers: 0,
        totalTransactions: 0,
        totalRewardsGiven: 0,
        totalCashbackGiven: 0,
        averageOrderValue: 0,
        customerRetentionRate: 0,
        lastUpdated: new Date()
      })
    ];
    
    const result = await pool.query(query, values);
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Find loyalty program by ID and organization
  static async findOne(where: { id: string; organizationId?: string }): Promise<LoyaltyProgramAttributes | null> {
    let query = `SELECT * FROM loyalty_programs WHERE id = $1`;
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
    
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Find loyalty program by organization
  static async findByOrganization(organizationId: string): Promise<LoyaltyProgramAttributes | null> {
    const query = `SELECT * FROM loyalty_programs WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1`;
    const result = await pool.query(query, [organizationId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Find all loyalty programs with filters
  static async findAll(where: any, options: any = {}): Promise<LoyaltyProgramAttributes[]> {
    let query = 'SELECT * FROM loyalty_programs WHERE 1=1';
    const values: any[] = [];
    let paramCount = 0;

    if (where.organizationId) {
      paramCount++;
      query += ` AND organization_id = $${paramCount}`;
      values.push(where.organizationId);
    }

    if (where.status) {
      paramCount++;
      query += ` AND status = $${paramCount}`;
      values.push(where.status);
    }

    if (where.type) {
      paramCount++;
      query += ` AND type = $${paramCount}`;
      values.push(where.type);
    }

    if (where.isActive !== undefined) {
      paramCount++;
      query += ` AND is_active = $${paramCount}`;
      values.push(where.isActive);
    }

    if (options.order) {
      query += ` ORDER BY ${options.order}`;
    }

    if (options.limit) {
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      values.push(options.limit);
    }

    if (options.offset) {
      paramCount++;
      query += ` OFFSET $${paramCount}`;
      values.push(options.offset);
    }

    const result = await pool.query(query, values);
    return result.rows.map(row => this.mapRowToLoyaltyProgram(row));
  }

  // Update loyalty program
  static async update(data: Partial<LoyaltyProgramAttributes>, where: { id: string; organizationId: string }): Promise<LoyaltyProgramAttributes | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 0;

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
      return await this.findOne(where);
    }

    paramCount++;
    fields.push(`updated_at = NOW()`);
    
    paramCount++;
    const whereClause = `id = $${paramCount}`;
    values.push(where.id);
    
    paramCount++;
    const organizationClause = `organization_id = $${paramCount}`;
    values.push(where.organizationId);

    const query = `
      UPDATE loyalty_programs 
      SET ${fields.join(', ')}
      WHERE ${whereClause} AND ${organizationClause}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Delete loyalty program
  static async destroy(where: { id: string; organizationId: string }): Promise<boolean> {
    const query = `
      DELETE FROM loyalty_programs 
      WHERE id = $1 AND organization_id = $2
    `;
    
    const result = await pool.query(query, [where.id, where.organizationId]);
    return (result.rowCount || 0) > 0;
  }

  // Activate loyalty program
  static async activate(where: { id: string; organizationId: string }): Promise<LoyaltyProgramAttributes | null> {
    const query = `
      UPDATE loyalty_programs 
      SET status = $1, is_active = true, updated_at = NOW()
      WHERE id = $2 AND organization_id = $3
      RETURNING *
    `;
    
    const result = await pool.query(query, [LoyaltyProgramStatus.ACTIVE, where.id, where.organizationId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Deactivate loyalty program
  static async deactivate(where: { id: string; organizationId: string }): Promise<LoyaltyProgramAttributes | null> {
    const query = `
      UPDATE loyalty_programs 
      SET status = $1, is_active = false, updated_at = NOW()
      WHERE id = $2 AND organization_id = $3
      RETURNING *
    `;
    
    const result = await pool.query(query, [LoyaltyProgramStatus.INACTIVE, where.id, where.organizationId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Update metrics
  static async updateMetrics(where: { id: string; organizationId: string }, metrics: any): Promise<LoyaltyProgramAttributes | null> {
    const query = `
      UPDATE loyalty_programs 
      SET metrics = $1, updated_at = NOW()
      WHERE id = $2 AND organization_id = $3
      RETURNING *
    `;
    
    const result = await pool.query(query, [JSON.stringify(metrics), where.id, where.organizationId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToLoyaltyProgram(result.rows[0]);
  }

  // Map database row to loyalty program object
  private static mapRowToLoyaltyProgram(row: any): LoyaltyProgramAttributes {
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      subtitle: row.subtitle,
      type: row.type,
      subtype: row.subtype,
      theme: row.theme,
      rewards: row.rewards,
      settings: row.settings,
      bonus: row.bonus,
      reminders: row.reminders,
      communication: row.communication,
      templates: row.templates,
      status: row.status,
      isActive: row.is_active,
      metrics: row.metrics,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Static helper methods
  static canBeActivated(program: LoyaltyProgramAttributes): boolean {
    return program.status === LoyaltyProgramStatus.DRAFT || program.status === LoyaltyProgramStatus.INACTIVE;
  }

  static canBeDeactivated(program: LoyaltyProgramAttributes): boolean {
    return program.status === LoyaltyProgramStatus.ACTIVE;
  }

  static canBeEdited(program: LoyaltyProgramAttributes): boolean {
    return program.status === LoyaltyProgramStatus.DRAFT || program.status === LoyaltyProgramStatus.INACTIVE;
  }

  static canBeDeleted(program: LoyaltyProgramAttributes): boolean {
    return program.status === LoyaltyProgramStatus.DRAFT;
  }

  static getProgramTypeDescription(type: LoyaltyProgramType): string {
    switch (type) {
      case LoyaltyProgramType.CASHBACK:
        return 'Cashback rewards based on purchase amount';
      case LoyaltyProgramType.AMOUNT_SPENT:
        return 'Points earned based on amount spent';
      case LoyaltyProgramType.VISIT_MADE:
        return 'Points earned based on number of visits';
      default:
        return 'Unknown program type';
    }
  }

  static calculateTierProgress(customerSpent: number, rewards: any[]): {
    currentTier: any;
    nextTier: any | null;
    progress: number;
  } {
    const sortedRewards = [...rewards].sort((a, b) => a.minSpent - b.minSpent);
    let currentTier = sortedRewards[0];
    let nextTier = null;

    for (let i = 0; i < sortedRewards.length; i++) {
      if (customerSpent >= sortedRewards[i].minSpent) {
        currentTier = sortedRewards[i];
        nextTier = i < sortedRewards.length - 1 ? sortedRewards[i + 1] : null;
      } else {
        break;
      }
    }

    const progress = nextTier 
      ? Math.min(100, ((customerSpent - currentTier.minSpent) / (nextTier.minSpent - currentTier.minSpent)) * 100)
      : 100;

    return { currentTier, nextTier, progress };
  }
}

export default LoyaltyProgram;
