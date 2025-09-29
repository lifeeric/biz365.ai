import LoyaltyProgram, { 
  LoyaltyProgramAttributes, 
  LoyaltyProgramCreationAttributes, 
  LoyaltyProgramType, 
  LoyaltyProgramStatus 
} from '../models/LoyaltyProgram';
import { sendSMS } from './smsService';
import emailService from './emailService';
import { sendWhatsApp } from './whatsappService';

export interface CreateLoyaltyProgramData {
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
}

export interface UpdateLoyaltyProgramData extends Partial<CreateLoyaltyProgramData> {
  status?: LoyaltyProgramStatus;
  isActive?: boolean;
  metrics?: any;
}

export interface LoyaltyProgramFilters {
  organizationId: string;
  status?: LoyaltyProgramStatus;
  type?: LoyaltyProgramType;
  isActive?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface LoyaltyAnalytics {
  totalPrograms: number;
  activePrograms: number;
  totalCustomers: number;
  totalTransactions: number;
  totalRewardsGiven: number;
  totalCashbackGiven: number;
  averageOrderValue: number;
  customerRetentionRate: number;
  topPerformingPrograms: any[];
  monthlyGrowth: any[];
}

export interface CustomerLoyaltyStatus {
  customerId: string;
  programId: string;
  currentTier: string;
  totalSpent: number;
  totalVisits: number;
  totalPoints: number;
  availableCashback: number;
  tierProgress: {
    currentTier: any;
    nextTier: any | null;
    progress: number;
  };
  lastTransaction: Date | null;
  joinDate: Date;
}

export interface LoyaltyTransaction {
  id: string;
  customerId: string;
  programId: string;
  organizationId: string;
  type: 'earn' | 'redeem' | 'expire' | 'bonus';
  amount: number;
  points: number;
  cashback: number;
  description: string;
  transactionData: any;
  createdAt: Date;
}

export class LoyaltyService {
  /**
   * Create a new loyalty program
   */
  static async createLoyaltyProgram(data: CreateLoyaltyProgramData): Promise<LoyaltyProgramAttributes> {
    // Validate loyalty program data
    await this.validateLoyaltyProgramData(data);
    
    // Set default values
    const programData: LoyaltyProgramCreationAttributes = {
      ...data,
      status: data.status || LoyaltyProgramStatus.DRAFT,
      isActive: false,
    };
    
    const program = await LoyaltyProgram.create(programData);
    return program;
  }

  /**
   * Update an existing loyalty program
   */
  static async updateLoyaltyProgram(id: string, organizationId: string, data: UpdateLoyaltyProgramData): Promise<LoyaltyProgramAttributes> {
    const program = await LoyaltyProgram.findOne({ id, organizationId });

    if (!program) {
      throw new Error('Loyalty program not found');
    }

    if (!LoyaltyProgram.canBeEdited(program)) {
      throw new Error('Loyalty program cannot be edited in current status');
    }

    // Validate data if provided
    if (data.name || data.type || data.rewards) {
      await this.validateLoyaltyProgramData(data as CreateLoyaltyProgramData);
    }

    const updatedProgram = await LoyaltyProgram.update(data, { id, organizationId });
    
    if (!updatedProgram) {
      throw new Error('Loyalty program not found');
    }
    
    return updatedProgram;
  }

  /**
   * Get loyalty programs with filters
   */
  static async getLoyaltyPrograms(filters: LoyaltyProgramFilters): Promise<{ programs: LoyaltyProgramAttributes[]; total: number }> {
    const programs = await LoyaltyProgram.findAll(filters, {
      limit: filters.limit || 50,
      offset: filters.offset || 0,
      order: 'created_at DESC',
    });

    // Get total count
    const countQuery = 'SELECT COUNT(*) FROM loyalty_programs WHERE 1=1';
    const countValues: any[] = [];
    let paramCount = 0;

    if (filters.organizationId) {
      paramCount++;
      countValues.push(filters.organizationId);
    }

    if (filters.status) {
      paramCount++;
      countValues.push(filters.status);
    }

    if (filters.type) {
      paramCount++;
      countValues.push(filters.type);
    }

    if (filters.isActive !== undefined) {
      paramCount++;
      countValues.push(filters.isActive);
    }

    const countQueryWithParams = countQuery + (countValues.length > 0 ? 
      countValues.map((_, i) => ` AND ${['organization_id', 'status', 'type', 'is_active'][i]} = $${i + 1}`).join('') : '');

    const { pool } = await import('../db/database');
    const countResult = await pool.query(countQueryWithParams, countValues);
    const total = parseInt(countResult.rows[0].count);

    return {
      programs,
      total,
    };
  }

  /**
   * Get loyalty program by ID
   */
  static async getLoyaltyProgramById(id: string, organizationId: string): Promise<LoyaltyProgramAttributes | null> {
    return await LoyaltyProgram.findOne({ id, organizationId });
  }

  /**
   * Get loyalty program by organization
   */
  static async getLoyaltyProgramByOrganization(organizationId: string): Promise<LoyaltyProgramAttributes | null> {
    return await LoyaltyProgram.findByOrganization(organizationId);
  }

  /**
   * Delete loyalty program
   */
  static async deleteLoyaltyProgram(id: string, organizationId: string): Promise<boolean> {
    const program = await LoyaltyProgram.findOne({ id, organizationId });

    if (!program) {
      throw new Error('Loyalty program not found');
    }

    if (!LoyaltyProgram.canBeDeleted(program)) {
      throw new Error('Loyalty program cannot be deleted in current status');
    }

    const deleted = await LoyaltyProgram.destroy({ id, organizationId });
    return deleted;
  }

  /**
   * Activate loyalty program
   */
  static async activateLoyaltyProgram(id: string, organizationId: string): Promise<LoyaltyProgramAttributes> {
    const program = await LoyaltyProgram.findOne({ id, organizationId });

    if (!program) {
      throw new Error('Loyalty program not found');
    }

    if (!LoyaltyProgram.canBeActivated(program)) {
      throw new Error('Loyalty program cannot be activated in current status');
    }

    // Validate program configuration before activation
    await this.validateProgramForActivation(program);

    const activatedProgram = await LoyaltyProgram.activate({ id, organizationId });
    
    if (!activatedProgram) {
      throw new Error('Loyalty program not found');
    }
    
    return activatedProgram;
  }

  /**
   * Deactivate loyalty program
   */
  static async deactivateLoyaltyProgram(id: string, organizationId: string): Promise<LoyaltyProgramAttributes> {
    const program = await LoyaltyProgram.findOne({ id, organizationId });

    if (!program) {
      throw new Error('Loyalty program not found');
    }

    if (!LoyaltyProgram.canBeDeactivated(program)) {
      throw new Error('Loyalty program cannot be deactivated in current status');
    }

    const deactivatedProgram = await LoyaltyProgram.deactivate({ id, organizationId });
    
    if (!deactivatedProgram) {
      throw new Error('Loyalty program not found');
    }
    
    return deactivatedProgram;
  }

  /**
   * Get loyalty program analytics
   */
  static async getLoyaltyAnalytics(organizationId: string): Promise<LoyaltyAnalytics> {
    const programs = await LoyaltyProgram.findAll({ organizationId });

    const totalPrograms = programs.length;
    const activePrograms = programs.filter(p => p.isActive).length;

    // Calculate aggregated metrics
    const totalCustomers = programs.reduce((sum, p) => sum + (p.metrics?.totalCustomers || 0), 0);
    const totalTransactions = programs.reduce((sum, p) => sum + (p.metrics?.totalTransactions || 0), 0);
    const totalRewardsGiven = programs.reduce((sum, p) => sum + (p.metrics?.totalRewardsGiven || 0), 0);
    const totalCashbackGiven = programs.reduce((sum, p) => sum + (p.metrics?.totalCashbackGiven || 0), 0);
    const averageOrderValue = programs.reduce((sum, p) => sum + (p.metrics?.averageOrderValue || 0), 0) / totalPrograms;
    const customerRetentionRate = programs.reduce((sum, p) => sum + (p.metrics?.customerRetentionRate || 0), 0) / totalPrograms;

    // Get top performing programs
    const topPerformingPrograms = programs
      .sort((a, b) => (b.metrics?.totalTransactions || 0) - (a.metrics?.totalTransactions || 0))
      .slice(0, 5)
      .map(program => ({
        id: program.id,
        name: program.name,
        type: program.type,
        totalTransactions: program.metrics?.totalTransactions || 0,
        totalRewardsGiven: program.metrics?.totalRewardsGiven || 0,
      }));

    // Mock monthly growth data
    const monthlyGrowth = [
      { month: 'Jan', customers: 120, transactions: 450, rewards: 89 },
      { month: 'Feb', customers: 145, transactions: 520, rewards: 102 },
      { month: 'Mar', customers: 167, transactions: 580, rewards: 115 },
      { month: 'Apr', customers: 189, transactions: 640, rewards: 128 },
      { month: 'May', customers: 210, transactions: 700, rewards: 142 },
      { month: 'Jun', customers: 235, transactions: 780, rewards: 158 },
    ];

    return {
      totalPrograms,
      activePrograms,
      totalCustomers,
      totalTransactions,
      totalRewardsGiven,
      totalCashbackGiven,
      averageOrderValue,
      customerRetentionRate,
      topPerformingPrograms,
      monthlyGrowth,
    };
  }

  /**
   * Get customer loyalty status
   */
  static async getCustomerLoyaltyStatus(customerId: string, programId: string): Promise<CustomerLoyaltyStatus | null> {
    // This would typically query the database for customer loyalty data
    // For now, return mock data
    const mockStatus: CustomerLoyaltyStatus = {
      customerId,
      programId,
      currentTier: 'Silver',
      totalSpent: 2500,
      totalVisits: 15,
      totalPoints: 375,
      availableCashback: 75,
      tierProgress: {
        currentTier: { name: 'Silver', minSpent: 1000, cashback: 3 },
        nextTier: { name: 'Gold', minSpent: 5000, cashback: 5 },
        progress: 37.5, // (2500 - 1000) / (5000 - 1000) * 100
      },
      lastTransaction: new Date('2024-01-25'),
      joinDate: new Date('2024-01-01'),
    };

    return mockStatus;
  }

  /**
   * Process loyalty transaction
   */
  static async processLoyaltyTransaction(transactionData: {
    customerId: string;
    programId: string;
    organizationId: string;
    transactionType: 'purchase' | 'visit' | 'profile_completion';
    amount?: number;
    visitCount?: number;
    profileFields?: string[];
  }): Promise<LoyaltyTransaction> {
    const program = await LoyaltyProgram.findOne({ id: transactionData.programId, organizationId: transactionData.organizationId });

    if (!program) {
      throw new Error('Loyalty program not found');
    }

    if (!program.isActive) {
      throw new Error('Loyalty program is not active');
    }

    // Calculate rewards based on program type and transaction
    let points = 0;
    let cashback = 0;
    let description = '';

    switch (program.type) {
      case LoyaltyProgramType.CASHBACK:
        if (transactionData.amount && transactionData.transactionType === 'purchase') {
          const tier = this.calculateCustomerTier(transactionData.amount, program.rewards);
          cashback = (transactionData.amount * tier.cashback) / 100;
          description = `Earned ${cashback.toFixed(2)} cashback (${tier.cashback}%)`;
        }
        break;

      case LoyaltyProgramType.AMOUNT_SPENT:
        if (transactionData.amount && transactionData.transactionType === 'purchase') {
          const tier = this.calculateCustomerTier(transactionData.amount, program.rewards);
          points = transactionData.amount * tier.pointsPerRs;
          description = `Earned ${points} points (${tier.pointsPerRs} per ₹)`;
        }
        break;

      case LoyaltyProgramType.VISIT_MADE:
        if (transactionData.visitCount && transactionData.transactionType === 'visit') {
          const tier = this.calculateCustomerTier(transactionData.visitCount, program.rewards);
          points = tier.pointsPerVisit;
          description = `Earned ${points} points for visit`;
        }
        break;
    }

    // Handle bonus rewards for profile completion
    if (transactionData.transactionType === 'profile_completion' && program.bonus.enabled) {
      const completedFields = transactionData.profileFields || [];
      const requiredFields = program.bonus.profileFields || [];
      const allFieldsCompleted = requiredFields.every(field => completedFields.includes(field));

      if (allFieldsCompleted) {
        cashback += program.bonus.amount;
        description += ` + ${program.bonus.amount} bonus cashback for profile completion`;
      }
    }

    // Create loyalty transaction record
    const loyaltyTransaction: LoyaltyTransaction = {
      id: crypto.randomUUID(),
      customerId: transactionData.customerId,
      programId: transactionData.programId,
      organizationId: transactionData.organizationId,
      type: 'earn',
      amount: transactionData.amount || 0,
      points,
      cashback,
      description,
      transactionData,
      createdAt: new Date(),
    };

    // Update program metrics
    await this.updateProgramMetrics(program.id, program.organizationId, {
      totalTransactions: (program.metrics?.totalTransactions || 0) + 1,
      totalRewardsGiven: (program.metrics?.totalRewardsGiven || 0) + 1,
      totalCashbackGiven: (program.metrics?.totalCashbackGiven || 0) + cashback,
      lastUpdated: new Date(),
    });

    return loyaltyTransaction;
  }

  /**
   * Test loyalty message
   */
  static async testLoyaltyMessage(testData: {
    mobile?: string;
    email?: string;
    orderValue?: number;
    templateType: string;
    programId: string;
    organizationId: string;
  }): Promise<{ sent: number; failed: number }> {
    const program = await LoyaltyProgram.findOne({ id: testData.programId, organizationId: testData.organizationId });

    if (!program) {
      throw new Error('Loyalty program not found');
    }

    let sent = 0;
    let failed = 0;

    // Get template content
    const template = program.templates[testData.templateType as keyof typeof program.templates];
    if (!template) {
      throw new Error('Template not found');
    }

    // Personalize message content
    const personalizedContent = this.personalizeTemplateContent(template, {
      customerName: 'Test Customer',
      businessName: 'Test Business',
      orderValue: testData.orderValue || 100,
      cashbackAmount: 5,
    });

    // Send messages through enabled channels
    if (program.communication.sms && testData.mobile && personalizedContent.sms) {
      try {
        await sendSMS(testData.mobile, personalizedContent.sms);
        sent++;
      } catch (error) {
        console.error('SMS send failed:', error);
        failed++;
      }
    }

    if (program.communication.email && testData.email && personalizedContent.email) {
      try {
        await emailService.sendEmail({
          to: testData.email,
          subject: 'Test Loyalty Message',
          html: personalizedContent.email
        });
        sent++;
      } catch (error) {
        console.error('Email send failed:', error);
        failed++;
      }
    }

    if (program.communication.whatsapp && testData.mobile && personalizedContent.whatsapp) {
      try {
        await sendWhatsApp(testData.mobile, personalizedContent.whatsapp);
        sent++;
      } catch (error) {
        console.error('WhatsApp send failed:', error);
        failed++;
      }
    }

    return { sent, failed };
  }

  /**
   * Validate loyalty program data
   */
  private static async validateLoyaltyProgramData(data: CreateLoyaltyProgramData): Promise<void> {
    // Validate required fields
    if (!data.name?.trim()) {
      throw new Error('Program name is required');
    }

    if (!data.type) {
      throw new Error('Program type is required');
    }

    if (!data.rewards || data.rewards.length === 0) {
      throw new Error('At least one reward stage is required');
    }

    // Validate reward stages
    data.rewards.forEach((reward, index) => {
      if (!reward.name?.trim()) {
        throw new Error(`Reward stage ${index + 1} name is required`);
      }
      if (reward.minSpent < 0) {
        throw new Error(`Reward stage ${index + 1} minimum spent cannot be negative`);
      }
    });

    // Validate communication channels
    const hasChannel = data.communication?.sms || 
                      data.communication?.email || 
                      data.communication?.whatsapp;
    if (!hasChannel) {
      throw new Error('At least one communication channel must be enabled');
    }

    // Validate theme
    if (!data.theme?.primaryColor) {
      throw new Error('Primary color is required');
    }
  }

  /**
   * Validate program for activation
   */
  private static async validateProgramForActivation(program: LoyaltyProgramAttributes): Promise<void> {
    // Check if program has valid configuration
    if (!program.rewards || program.rewards.length === 0) {
      throw new Error('Program must have at least one reward stage');
    }

    // Check if communication is properly configured
    const hasChannel = program.communication?.sms || 
                      program.communication?.email || 
                      program.communication?.whatsapp;
    if (!hasChannel) {
      throw new Error('At least one communication channel must be enabled');
    }

    // Check if templates are configured for enabled channels
    if (program.communication.sms && !program.templates?.welcome?.sms) {
      throw new Error('SMS templates must be configured when SMS channel is enabled');
    }

    if (program.communication.email && !program.templates?.welcome?.email) {
      throw new Error('Email templates must be configured when email channel is enabled');
    }

    if (program.communication.whatsapp && !program.templates?.welcome?.whatsapp) {
      throw new Error('WhatsApp templates must be configured when WhatsApp channel is enabled');
    }
  }

  /**
   * Calculate customer tier based on spending/visits
   */
  private static calculateCustomerTier(value: number, rewards: any[]): any {
    const sortedRewards = [...rewards].sort((a, b) => a.minSpent - b.minSpent);
    let currentTier = sortedRewards[0];

    for (const reward of sortedRewards) {
      if (value >= reward.minSpent) {
        currentTier = reward;
      } else {
        break;
      }
    }

    return currentTier;
  }

  /**
   * Update program metrics
   */
  private static async updateProgramMetrics(programId: string, organizationId: string, metricsUpdate: any): Promise<void> {
    const program = await LoyaltyProgram.findOne({ id: programId, organizationId });
    if (!program) return;

    const updatedMetrics = {
      ...program.metrics,
      ...metricsUpdate,
    };

    await LoyaltyProgram.updateMetrics({ id: programId, organizationId }, updatedMetrics);
  }

  /**
   * Personalize template content
   */
  private static personalizeTemplateContent(template: any, data: any): any {
    const personalized = { ...template };

    if (personalized.sms) {
      personalized.sms = this.replacePlaceholders(personalized.sms, data);
    }

    if (personalized.email) {
      personalized.email = this.replacePlaceholders(personalized.email, data);
    }

    if (personalized.whatsapp) {
      personalized.whatsapp = this.replacePlaceholders(personalized.whatsapp, data);
    }

    return personalized;
  }

  /**
   * Replace placeholders in template content
   */
  private static replacePlaceholders(content: string, data: any): string {
    return content
      .replace(/\{\{customer_name\}\}/g, data.customerName || 'Valued Customer')
      .replace(/\{\{business_name\}\}/g, data.businessName || 'Our Business')
      .replace(/\{\{order_value\}\}/g, data.orderValue?.toString() || '0')
      .replace(/\{\{cashback_amount\}\}/g, data.cashbackAmount?.toString() || '0');
  }
}

export default LoyaltyService;
