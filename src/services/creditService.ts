/**
 * Credit Service
 * Comprehensive credit management with real-time tracking and audit
 */

import { Op, Transaction } from 'sequelize';
import { sequelize } from '../config/database';
import { User } from '../models/User';
import { UserCredits } from '../models/UserCredits';
import { CreditLedger } from '../models/CreditLedger';
import { CreditRules } from '../models/CreditRules';

export interface CreditBalance {
  smsBalance: number;
  emailBalance: number;
  whatsappBalance: number;
  totalSmsUsed: number;
  totalEmailUsed: number;
  totalWhatsappUsed: number;
  lastSmsUsage?: Date;
  lastEmailUsage?: Date;
  lastWhatsappUsage?: Date;
  smsLimit?: number;
  emailLimit?: number;
  whatsappLimit?: number;
}

export interface CreditUsage {
  userId: string;
  userEmail: string;
  userName: string;
  organizationId: string;
  balances: CreditBalance;
  totalUsed: number;
  lastUsage?: Date;
  forecast?: {
    smsProjected: number;
    emailProjected: number;
    whatsappProjected: number;
  };
}

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  campaignId?: string;
  channel: 'SMS' | 'Email' | 'WhatsApp';
  action: 'send' | 'schedule' | 'refund' | 'topup' | 'deduction';
  units: number;
  creditsDebited: number;
  creditsRefunded?: number;
  ruleSnapshot: any;
  batchSize?: number;
  audienceSize?: number;
  campaignName?: string;
  status: 'success' | 'failed' | 'partial' | 'pending' | 'refunded';
  errorMessage?: string;
  processedAt?: Date;
  createdAt: Date;
}

export interface CreditDeductionRequest {
  userId: string;
  organizationId: string;
  campaignId?: string;
  channel: 'SMS' | 'Email' | 'WhatsApp';
  action: 'send' | 'schedule';
  units: number;
  batchSize?: number;
  audienceSize?: number;
  campaignName?: string;
  idempotencyKey?: string;
  messageContent?: string;
  hasMedia?: boolean;
  hasAttachments?: boolean;
}

class CreditService {
  /**
   * Get user credit balances
   */
  async getUserCredits(userId: string, organizationId: string): Promise<CreditBalance> {
    try {
      const userCredits = await UserCredits.findOne({
        where: {
          userId,
          organizationId
        }
      });

      if (!userCredits) {
        // Auto-provision default credits for new users
        return await this.provisionDefaultCredits(userId, organizationId);
      }

      return {
        smsBalance: userCredits.smsBalance,
        emailBalance: userCredits.emailBalance,
        whatsappBalance: userCredits.whatsappBalance,
        totalSmsUsed: userCredits.totalSmsUsed,
        totalEmailUsed: userCredits.totalEmailUsed,
        totalWhatsappUsed: userCredits.totalWhatsappUsed,
        lastSmsUsage: userCredits.lastSmsUsage,
        lastEmailUsage: userCredits.lastEmailUsage,
        lastWhatsappUsage: userCredits.lastWhatsappUsage,
        smsLimit: userCredits.smsLimit,
        emailLimit: userCredits.emailLimit,
        whatsappLimit: userCredits.whatsappLimit
      };
    } catch (error) {
      console.error('Error getting user credits:', error);
      throw new Error('Failed to get user credits');
    }
  }

  /**
   * Provision default credits for new users
   */
  async provisionDefaultCredits(userId: string, organizationId: string): Promise<CreditBalance> {
    const transaction = await sequelize.transaction();

    try {
      // Get active credit rules for default limits
      const activeRules = await this.getActiveCreditRules(organizationId);
      
      const defaultCredits = {
        smsBalance: activeRules.freePlanLimits.smsMonthlyLimit,
        emailBalance: activeRules.freePlanLimits.emailMonthlyLimit,
        whatsappBalance: activeRules.freePlanLimits.whatsappMonthlyLimit,
        totalSmsUsed: 0,
        totalEmailUsed: 0,
        totalWhatsappUsed: 0,
        smsLimit: activeRules.freePlanLimits.smsMonthlyLimit,
        emailLimit: activeRules.freePlanLimits.emailMonthlyLimit,
        whatsappLimit: activeRules.freePlanLimits.whatsappMonthlyLimit
      };

      // Create user credits record
      const userCredits = await UserCredits.create({
        userId,
        organizationId,
        ...defaultCredits
      }, { transaction });

      // Log the credit provision
      await CreditLedger.create({
        userId,
        organizationId,
        channel: 'SMS', // Use SMS as primary channel for logging
        action: 'topup',
        units: 0,
        creditsDebited: 0,
        ruleSnapshot: {
          smsCharsPerCredit: activeRules.smsCharsPerCredit,
          whatsappCreditsPerMsg: activeRules.whatsappCreditsPerMsg,
          emailCreditsPerMsg: activeRules.emailCreditsPerMsg,
          ruleVersion: activeRules.version,
          appliedAt: new Date()
        },
        status: 'success',
        notes: 'Default credits provisioned for new user',
        processedAt: new Date()
      }, { transaction });

      await transaction.commit();

      return defaultCredits;
    } catch (error) {
      await transaction.rollback();
      console.error('Error provisioning default credits:', error);
      throw new Error('Failed to provision default credits');
    }
  }

  /**
   * Deduct credits atomically
   */
  async deductCredits(request: CreditDeductionRequest): Promise<{
    success: boolean;
    creditsDeducted: number;
    remainingBalance: number;
    ledgerEntry: CreditLedgerEntry;
  }> {
    const transaction = await sequelize.transaction();

    try {
      const { userId, organizationId, channel, action, units, idempotencyKey } = request;

      // Check for duplicate transaction
      if (idempotencyKey) {
        const existingEntry = await CreditLedger.findOne({
          where: { idempotencyKey },
          transaction
        });

        if (existingEntry) {
          await transaction.rollback();
          return {
            success: true,
            creditsDeducted: existingEntry.creditsDebited,
            remainingBalance: await this.getChannelBalance(userId, organizationId, channel),
            ledgerEntry: existingEntry as CreditLedgerEntry
          };
        }
      }

      // Get current balance
      const userCredits = await UserCredits.findOne({
        where: { userId, organizationId },
        transaction
      });

      if (!userCredits) {
        throw new Error('User credits not found');
      }

      // Calculate credits needed
      const creditsNeeded = await this.calculateCreditsNeeded(request);
      
      // Check sufficient balance
      const currentBalance = this.getChannelBalanceFromRecord(userCredits, channel);
      if (currentBalance < creditsNeeded) {
        await transaction.rollback();
        throw new Error(`Insufficient ${channel} credits. Required: ${creditsNeeded}, Available: ${currentBalance}`);
      }

      // Get active rules for snapshot
      const activeRules = await this.getActiveCreditRules(organizationId);

      // Deduct credits
      const newBalance = currentBalance - creditsNeeded;
      await this.updateChannelBalance(userCredits, channel, newBalance, transaction);

      // Create ledger entry
      const ledgerEntry = await CreditLedger.create({
        userId,
        organizationId,
        campaignId: request.campaignId,
        channel,
        action,
        units,
        creditsDebited: creditsNeeded,
        ruleSnapshot: {
          smsCharsPerCredit: activeRules.smsCharsPerCredit,
          whatsappCreditsPerMsg: activeRules.whatsappCreditsPerMsg,
          emailCreditsPerMsg: activeRules.emailCreditsPerMsg,
          ruleVersion: activeRules.version,
          appliedAt: new Date()
        },
        batchSize: request.batchSize,
        audienceSize: request.audienceSize,
        campaignName: request.campaignName,
        status: 'success',
        idempotencyKey,
        processedAt: new Date()
      }, { transaction });

      await transaction.commit();

      return {
        success: true,
        creditsDeducted: creditsNeeded,
        remainingBalance: newBalance,
        ledgerEntry: ledgerEntry as CreditLedgerEntry
      };
    } catch (error) {
      await transaction.rollback();
      console.error('Error deducting credits:', error);
      throw error;
    }
  }

  /**
   * Calculate credits needed for a request
   */
  private async calculateCreditsNeeded(request: CreditDeductionRequest): Promise<number> {
    const { channel, units, messageContent, hasMedia, hasAttachments } = request;
    
    const activeRules = await this.getActiveCreditRules(request.organizationId);

    switch (channel) {
      case 'SMS':
        if (messageContent) {
          const messageLength = messageContent.length;
          const creditsPerMessage = Math.ceil(messageLength / activeRules.smsCharsPerCredit);
          return creditsPerMessage * units;
        }
        return units; // Default 1 credit per SMS

      case 'WhatsApp':
        let whatsappCredits = activeRules.whatsappCreditsPerMsg * units;
        if (hasMedia) {
          whatsappCredits *= activeRules.whatsappMediaMultiplier;
        }
        return Math.ceil(whatsappCredits);

      case 'Email':
        let emailCredits = activeRules.emailCreditsPerMsg * units;
        if (hasAttachments) {
          emailCredits *= activeRules.emailAttachmentMultiplier;
        }
        return Math.ceil(emailCredits);

      default:
        return units;
    }
  }

  /**
   * Get active credit rules
   */
  async getActiveCreditRules(organizationId: string): Promise<CreditRules> {
    try {
      const activeRules = await CreditRules.findOne({
        where: {
          organizationId,
          isActive: true,
          activeFrom: { [Op.lte]: new Date() }
        },
        order: [['activeFrom', 'DESC']]
      });

      if (!activeRules) {
        // Return default rules if none configured
        return {
          id: 'default',
          organizationId,
          version: '1.0.0',
          isActive: true,
          activeFrom: new Date(),
          smsCharsPerCredit: 50,
          smsMaxLength: 160,
          smsLongMessageMultiplier: 1.0,
          whatsappCreditsPerMsg: 1,
          whatsappMediaMultiplier: 1.0,
          emailCreditsPerMsg: 1,
          emailAttachmentMultiplier: 1.0,
          freePlanLimits: {
            smsMonthlyLimit: 100,
            emailMonthlyLimit: 100,
            whatsappMonthlyLimit: 100
          },
          proPlanLimits: {
            smsMonthlyLimit: 1000,
            emailMonthlyLimit: 1000,
            whatsappMonthlyLimit: 1000
          },
          createdBy: 'system',
          createdAt: new Date(),
          updatedAt: new Date()
        } as CreditRules;
      }

      return activeRules;
    } catch (error) {
      console.error('Error getting active credit rules:', error);
      throw new Error('Failed to get active credit rules');
    }
  }

  /**
   * Get credit ledger for user
   */
  async getUserCreditLedger(userId: string, organizationId: string, options: {
    from?: Date;
    to?: Date;
    channel?: 'SMS' | 'Email' | 'WhatsApp';
    campaignId?: string;
    action?: 'send' | 'schedule' | 'refund' | 'topup' | 'deduction';
    status?: 'success' | 'failed' | 'partial' | 'pending' | 'refunded';
    page?: number;
    size?: number;
  } = {}): Promise<{ entries: CreditLedgerEntry[]; total: number; page: number; size: number }> {
    try {
      const { from, to, channel, campaignId, action, status, page = 1, size = 50 } = options;

      const whereClause: any = {
        userId,
        organizationId
      };

      if (from || to) {
        whereClause.createdAt = {};
        if (from) whereClause.createdAt[Op.gte] = from;
        if (to) whereClause.createdAt[Op.lte] = to;
      }

      if (channel) whereClause.channel = channel;
      if (campaignId) whereClause.campaignId = campaignId;
      if (action) whereClause.action = action;
      if (status) whereClause.status = status;

      const { count, rows } = await CreditLedger.findAndCountAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
        limit: size,
        offset: (page - 1) * size
      });

      return {
        entries: rows as CreditLedgerEntry[],
        total: count,
        page,
        size
      };
    } catch (error) {
      console.error('Error getting user credit ledger:', error);
      throw new Error('Failed to get user credit ledger');
    }
  }

  /**
   * Get admin credit usage across all users
   */
  async getAdminCreditUsage(organizationId: string, options: {
    search?: string;
    from?: Date;
    to?: Date;
    page?: number;
    size?: number;
  } = {}): Promise<{ usage: CreditUsage[]; total: number; page: number; size: number }> {
    try {
      const { search, from, to, page = 1, size = 50 } = options;

      // Build user search condition
      let userWhereClause: any = { organizationId };
      if (search) {
        userWhereClause[Op.or] = [
          { firstName: { [Op.iLike]: `%${search}%` } },
          { lastName: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } }
        ];
      }

      const users = await User.findAll({
        where: userWhereClause,
        limit: size,
        offset: (page - 1) * size
      });

      const usage: CreditUsage[] = [];

      for (const user of users) {
        const balances = await this.getUserCredits(user.id, organizationId);
        
        // Get total usage in date range
        const ledgerOptions: any = { from, to };
        const ledger = await this.getUserCreditLedger(user.id, organizationId, ledgerOptions);
        
        const totalUsed = ledger.entries.reduce((sum, entry) => sum + entry.creditsDebited, 0);
        const lastUsage = ledger.entries[0]?.createdAt;

        usage.push({
          userId: user.id,
          userEmail: user.email,
          userName: `${user.firstName} ${user.lastName}`,
          organizationId,
          balances,
          totalUsed,
          lastUsage,
          forecast: this.calculateForecast(balances, ledger.entries)
        });
      }

      const total = await User.count({ where: userWhereClause });

      return {
        usage,
        total,
        page,
        size
      };
    } catch (error) {
      console.error('Error getting admin credit usage:', error);
      throw new Error('Failed to get admin credit usage');
    }
  }

  /**
   * Calculate usage forecast
   */
  private calculateForecast(balances: CreditBalance, recentEntries: CreditLedgerEntry[]): {
    smsProjected: number;
    emailProjected: number;
    whatsappProjected: number;
  } {
    // Simple forecast based on recent usage patterns
    const last30Days = recentEntries.filter(entry => {
      const daysDiff = (Date.now() - entry.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      return daysDiff <= 30;
    });

    const smsUsage = last30Days.filter(e => e.channel === 'SMS').reduce((sum, e) => sum + e.creditsDebited, 0);
    const emailUsage = last30Days.filter(e => e.channel === 'Email').reduce((sum, e) => sum + e.creditsDebited, 0);
    const whatsappUsage = last30Days.filter(e => e.channel === 'WhatsApp').reduce((sum, e) => sum + e.creditsDebited, 0);

    return {
      smsProjected: Math.max(0, balances.smsBalance - smsUsage),
      emailProjected: Math.max(0, balances.emailBalance - emailUsage),
      whatsappProjected: Math.max(0, balances.whatsappBalance - whatsappUsage)
    };
  }

  /**
   * Helper methods
   */
  private async getChannelBalance(userId: string, organizationId: string, channel: 'SMS' | 'Email' | 'WhatsApp'): Promise<number> {
    const userCredits = await UserCredits.findOne({
      where: { userId, organizationId }
    });

    if (!userCredits) return 0;

    return this.getChannelBalanceFromRecord(userCredits, channel);
  }

  private getChannelBalanceFromRecord(userCredits: UserCredits, channel: 'SMS' | 'Email' | 'WhatsApp'): number {
    switch (channel) {
      case 'SMS': return userCredits.smsBalance;
      case 'Email': return userCredits.emailBalance;
      case 'WhatsApp': return userCredits.whatsappBalance;
      default: return 0;
    }
  }

  private async updateChannelBalance(userCredits: UserCredits, channel: 'SMS' | 'Email' | 'WhatsApp', newBalance: number, transaction: Transaction): Promise<void> {
    const updateData: any = {};
    const timestampData: any = {};

    switch (channel) {
      case 'SMS':
        updateData.smsBalance = newBalance;
        updateData.totalSmsUsed = userCredits.totalSmsUsed + (userCredits.smsBalance - newBalance);
        timestampData.lastSmsUsage = new Date();
        break;
      case 'Email':
        updateData.emailBalance = newBalance;
        updateData.totalEmailUsed = userCredits.totalEmailUsed + (userCredits.emailBalance - newBalance);
        timestampData.lastEmailUsage = new Date();
        break;
      case 'WhatsApp':
        updateData.whatsappBalance = newBalance;
        updateData.totalWhatsappUsed = userCredits.totalWhatsappUsed + (userCredits.whatsappBalance - newBalance);
        timestampData.lastWhatsappUsage = new Date();
        break;
    }

    await userCredits.update({
      ...updateData,
      ...timestampData
    }, { transaction });
  }

  /**
   * Refund credits
   */
  async refundCredits(ledgerEntryId: string, reason: string, userId: string): Promise<void> {
    const transaction = await sequelize.transaction();

    try {
      const ledgerEntry = await CreditLedger.findByPk(ledgerEntryId, { transaction });
      
      if (!ledgerEntry) {
        throw new Error('Ledger entry not found');
      }

      if (ledgerEntry.status === 'refunded') {
        throw new Error('Credits already refunded');
      }

      // Refund credits to user balance
      const userCredits = await UserCredits.findOne({
        where: {
          userId: ledgerEntry.userId,
          organizationId: ledgerEntry.organizationId
        },
        transaction
      });

      if (!userCredits) {
        throw new Error('User credits not found');
      }

      // Add credits back to balance
      const refundAmount = ledgerEntry.creditsDebited;
      await this.updateChannelBalance(userCredits, ledgerEntry.channel, 
        this.getChannelBalanceFromRecord(userCredits, ledgerEntry.channel) + refundAmount, transaction);

      // Update ledger entry
      await ledgerEntry.update({
        status: 'refunded',
        creditsRefunded: refundAmount,
        refundedAt: new Date(),
        notes: reason
      }, { transaction });

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      console.error('Error refunding credits:', error);
      throw error;
    }
  }
}

export default new CreditService();
