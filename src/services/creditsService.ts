import { Op } from 'sequelize';
import { UserCreditsAttributes, UserCreditsCreationAttributes } from '../models/UserCredits';
import { CreditTransactionAttributes, CreditTransactionCreationAttributes } from '../models/CreditTransaction';

// Get models from global scope
const UserCredits = (global as any).UserCredits;
const CreditTransaction = (global as any).CreditTransaction;

export type CreditChannel = 'sms' | 'email' | 'whatsapp';
export type TransactionType = 'debit' | 'credit' | 'refund';

export interface CreditsBalance {
  sms: number;
  email: number;
  whatsapp: number;
  total: number;
}

export interface CreditsUsage {
  smsUsed: number;
  emailUsed: number;
  whatsappUsed: number;
  totalUsed: number;
}

export interface CreditsAllocation {
  smsCredits: number;
  emailCredits: number;
  whatsappCredits: number;
  totalCredits: number;
}

export class CreditsService {
  
  // =====================================================
  // CREDITS MANAGEMENT
  // =====================================================

  // Get user credits
  async getUserCredits(userId: string, organizationId: string): Promise<UserCreditsAttributes | null> {
    try {
      const credits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      return credits ? credits.toJSON() : null;
    } catch (error) {
      console.error('Error getting user credits:', error);
      throw new Error('Failed to get user credits');
    }
  }

  // Initialize user credits (default allocation)
  async initializeUserCredits(userId: string, organizationId: string, customAllocation?: CreditsAllocation): Promise<UserCreditsAttributes> {
    try {
      const allocation = customAllocation || {
        smsCredits: 100,
        emailCredits: 100,
        whatsappCredits: 100,
        totalCredits: 300
      };

      const credits = await UserCredits.create({
        userId,
        organizationId,
        smsCredits: allocation.smsCredits,
        emailCredits: allocation.emailCredits,
        whatsappCredits: allocation.whatsappCredits,
        smsUsed: 0,
        emailUsed: 0,
        whatsappUsed: 0,
        totalSmsTransactions: 0,
        totalEmailTransactions: 0,
        totalWhatsappTransactions: 0
      });

      // Log initial credit allocation
      await this.logTransaction(userId, organizationId, 'credit', 'sms', allocation.smsCredits, 'Initial SMS credits allocation');
      await this.logTransaction(userId, organizationId, 'credit', 'email', allocation.emailCredits, 'Initial Email credits allocation');
      await this.logTransaction(userId, organizationId, 'credit', 'whatsapp', allocation.whatsappCredits, 'Initial WhatsApp credits allocation');

      return credits.toJSON();
    } catch (error) {
      console.error('Error initializing user credits:', error);
      throw new Error('Failed to initialize user credits');
    }
  }

  // Update credits allocation
  async updateCreditsAllocation(userId: string, organizationId: string, newAllocation: CreditsAllocation): Promise<UserCreditsAttributes | null> {
    try {
      const credits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      if (!credits) {
        return null;
      }

      const oldAllocation = {
        smsCredits: credits.smsCredits,
        emailCredits: credits.emailCredits,
        whatsappCredits: credits.whatsappCredits
      };

      await credits.update({
        smsCredits: newAllocation.smsCredits,
        emailCredits: newAllocation.emailCredits,
        whatsappCredits: newAllocation.whatsappCredits
      });

      // Log allocation changes
      if (newAllocation.smsCredits !== oldAllocation.smsCredits) {
        const difference = newAllocation.smsCredits - oldAllocation.smsCredits;
        await this.logTransaction(userId, organizationId, difference > 0 ? 'credit' : 'debit', 'sms', Math.abs(difference), 'SMS credits allocation updated');
      }

      if (newAllocation.emailCredits !== oldAllocation.emailCredits) {
        const difference = newAllocation.emailCredits - oldAllocation.emailCredits;
        await this.logTransaction(userId, organizationId, difference > 0 ? 'credit' : 'debit', 'email', Math.abs(difference), 'Email credits allocation updated');
      }

      if (newAllocation.whatsappCredits !== oldAllocation.whatsappCredits) {
        const difference = newAllocation.whatsappCredits - oldAllocation.whatsappCredits;
        await this.logTransaction(userId, organizationId, difference > 0 ? 'credit' : 'debit', 'whatsapp', Math.abs(difference), 'WhatsApp credits allocation updated');
      }

      return credits.toJSON();
    } catch (error) {
      console.error('Error updating credits allocation:', error);
      throw new Error('Failed to update credits allocation');
    }
  }

  // =====================================================
  // CREDIT USAGE AND VALIDATION
  // =====================================================

  // Check if user has sufficient credits
  async checkCreditsAvailability(userId: string, organizationId: string, requiredCredits: { sms?: number; email?: number; whatsapp?: number }): Promise<{ available: boolean; details: any }> {
    try {
      const credits = await this.getUserCredits(userId, organizationId);

      if (!credits) {
        return { available: false, details: { error: 'User credits not found' } };
      }

      const availability = {
        sms: requiredCredits.sms ? credits.smsCredits - (credits.smsUsed || 0) >= requiredCredits.sms : true,
        email: requiredCredits.email ? credits.emailCredits - (credits.emailUsed || 0) >= requiredCredits.email : true,
        whatsapp: requiredCredits.whatsapp ? credits.whatsappCredits - (credits.whatsappUsed || 0) >= requiredCredits.whatsapp : true
      };

      const available = availability.sms && availability.email && availability.whatsapp;

      return {
        available,
        details: {
          required: requiredCredits,
          available: {
            sms: credits.smsCredits - (credits.smsUsed || 0),
            email: credits.emailCredits - (credits.emailUsed || 0),
            whatsapp: credits.whatsappCredits - (credits.whatsappUsed || 0)
          },
          usage: {
            sms: credits.smsUsed,
            email: credits.emailUsed,
            whatsapp: credits.whatsappUsed
          },
          allocation: {
            sms: credits.smsCredits,
            email: credits.emailCredits,
            whatsapp: credits.whatsappCredits
          }
        }
      };
    } catch (error) {
      console.error('Error checking credits availability:', error);
      throw new Error('Failed to check credits availability');
    }
  }

  // Deduct credits for campaign
  async deductCredits(userId: string, organizationId: string, creditsToDeduct: { sms?: number; email?: number; whatsapp?: number }, campaignId?: string, description?: string): Promise<CreditsBalance> {
    try {
      const credits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      if (!credits) {
        throw new Error('User credits not found');
      }

      // Validate sufficient credits
      const availability = await this.checkCreditsAvailability(userId, organizationId, creditsToDeduct);
      if (!availability.available) {
        throw new Error('Insufficient credits');
      }

      // Update used credits
      const newSmsUsed = ((credits as any).smsUsed || 0) + (creditsToDeduct.sms || 0);
      const newEmailUsed = ((credits as any).emailUsed || 0) + (creditsToDeduct.email || 0);
      const newWhatsappUsed = ((credits as any).whatsappUsed || 0) + (creditsToDeduct.whatsapp || 0);

      await credits.update({
        smsUsed: newSmsUsed,
        emailUsed: newEmailUsed,
        whatsappUsed: newWhatsappUsed,
        totalSmsTransactions: credits.totalSmsTransactions + (creditsToDeduct.sms ? 1 : 0),
        totalEmailTransactions: credits.totalEmailTransactions + (creditsToDeduct.email ? 1 : 0),
        totalWhatsappTransactions: credits.totalWhatsappTransactions + (creditsToDeduct.whatsapp ? 1 : 0)
      });

      // Log transactions
      if (creditsToDeduct.sms && creditsToDeduct.sms > 0) {
        await this.logTransaction(userId, organizationId, 'debit', 'sms', creditsToDeduct.sms, description || 'SMS campaign credits used', campaignId);
      }

      if (creditsToDeduct.email && creditsToDeduct.email > 0) {
        await this.logTransaction(userId, organizationId, 'debit', 'email', creditsToDeduct.email, description || 'Email campaign credits used', campaignId);
      }

      if (creditsToDeduct.whatsapp && creditsToDeduct.whatsapp > 0) {
        await this.logTransaction(userId, organizationId, 'debit', 'whatsapp', creditsToDeduct.whatsapp, description || 'WhatsApp campaign credits used', campaignId);
      }

      // Return updated balance
      return {
        sms: credits.smsCredits - newSmsUsed,
        email: credits.emailCredits - newEmailUsed,
        whatsapp: credits.whatsappCredits - newWhatsappUsed,
        total: (credits.smsCredits - newSmsUsed) + (credits.emailCredits - newEmailUsed) + (credits.whatsappCredits - newWhatsappUsed)
      };
    } catch (error) {
      console.error('Error deducting credits:', error);
      throw new Error('Failed to deduct credits');
    }
  }

  // Refund credits
  async refundCredits(userId: string, organizationId: string, creditsToRefund: { sms?: number; email?: number; whatsapp?: number }, campaignId?: string, description?: string): Promise<CreditsBalance> {
    try {
      const credits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      if (!credits) {
        throw new Error('User credits not found');
      }

      // Update used credits (subtract refunded amount)
      const newSmsUsed = Math.max(0, ((credits as any).smsUsed || 0) - (creditsToRefund.sms || 0));
      const newEmailUsed = Math.max(0, ((credits as any).emailUsed || 0) - (creditsToRefund.email || 0));
      const newWhatsappUsed = Math.max(0, ((credits as any).whatsappUsed || 0) - (creditsToRefund.whatsapp || 0));

      await credits.update({
        smsUsed: newSmsUsed,
        emailUsed: newEmailUsed,
        whatsappUsed: newWhatsappUsed
      });

      // Log refund transactions
      if (creditsToRefund.sms && creditsToRefund.sms > 0) {
        await this.logTransaction(userId, organizationId, 'refund', 'sms', creditsToRefund.sms, description || 'SMS campaign credits refunded', campaignId);
      }

      if (creditsToRefund.email && creditsToRefund.email > 0) {
        await this.logTransaction(userId, organizationId, 'refund', 'email', creditsToRefund.email, description || 'Email campaign credits refunded', campaignId);
      }

      if (creditsToRefund.whatsapp && creditsToRefund.whatsapp > 0) {
        await this.logTransaction(userId, organizationId, 'refund', 'whatsapp', creditsToRefund.whatsapp, description || 'WhatsApp campaign credits refunded', campaignId);
      }

      // Return updated balance
      return {
        sms: credits.smsCredits - newSmsUsed,
        email: credits.emailCredits - newEmailUsed,
        whatsapp: credits.whatsappCredits - newWhatsappUsed,
        total: (credits.smsCredits - newSmsUsed) + (credits.emailCredits - newEmailUsed) + (credits.whatsappCredits - newWhatsappUsed)
      };
    } catch (error) {
      console.error('Error refunding credits:', error);
      throw new Error('Failed to refund credits');
    }
  }

  // =====================================================
  // CREDITS CALCULATION
  // =====================================================

  // Calculate SMS credits based on character count
  calculateSMSCredits(message: string, companyName: string): number {
    const greeting = 'Dear Customer,';
    const fullMessage = `${greeting}\n${message}\n-${companyName}`;
    const charCount = fullMessage.length;
    return Math.ceil(charCount / 50); // 50 characters per credit, rounded up
  }

  // Calculate credits for campaign
  calculateCampaignCredits(campaignData: any): { sms?: number; email?: number; whatsapp?: number } {
    const credits: any = {};

    if (campaignData.channels) {
      campaignData.channels.forEach((channel: CreditChannel) => {
        switch (channel) {
          case 'sms':
            if (campaignData.smsContent) {
              credits['sms'] = this.calculateSMSCredits(campaignData.smsContent, campaignData.campaignName || 'Company');
            }
            break;
          case 'email':
            credits['email'] = 1; // 1 credit per email
            break;
          case 'whatsapp':
            credits['whatsapp'] = 1; // 1 credit per WhatsApp message
            break;
        }
      });
    }

    return credits;
  }

  // =====================================================
  // TRANSACTION HISTORY
  // =====================================================

  // Log transaction
  private async logTransaction(userId: string, organizationId: string, transactionType: TransactionType, channel: CreditChannel, amount: number, description: string, campaignId?: string): Promise<void> {
    try {
      const credits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      if (!credits) {
        throw new Error('User credits not found for transaction logging');
      }

      // Calculate balance after transaction
      let balanceAfter: number;
      switch (channel) {
        case 'sms':
          balanceAfter = transactionType === 'debit' 
            ? credits.smsCredits - credits.smsUsed - amount
            : credits.smsCredits - credits.smsUsed + amount;
          break;
        case 'email':
          balanceAfter = transactionType === 'debit'
            ? credits.emailCredits - credits.emailUsed - amount
            : credits.emailCredits - credits.emailUsed + amount;
          break;
        case 'whatsapp':
          balanceAfter = transactionType === 'debit'
            ? credits.whatsappCredits - credits.whatsappUsed - amount
            : credits.whatsappCredits - credits.whatsappUsed + amount;
          break;
        default:
          balanceAfter = 0;
      }

      await CreditTransaction.create({
        userId,
        organizationId,
        campaignId,
        transactionType,
        channel,
        amount,
        description,
        balanceAfter
      });
    } catch (error) {
      console.error('Error logging transaction:', error);
      // Don't throw error for logging failures
    }
  }

  // Get transaction history
  async getTransactionHistory(userId: string, organizationId: string, limit: number = 50, offset: number = 0): Promise<CreditTransactionAttributes[]> {
    try {
      const transactions = await CreditTransaction.findAll({
        where: { userId, organizationId },
        limit,
        offset,
        order: [['createdAt', 'DESC']]
      });

      return transactions.map((transaction: any) => transaction.toJSON());
    } catch (error) {
      console.error('Error getting transaction history:', error);
      throw new Error('Failed to get transaction history');
    }
  }

  // Get credits summary
  async getCreditsSummary(userId: string, organizationId: string): Promise<any> {
    try {
      const credits = await this.getUserCredits(userId, organizationId);

      if (!credits) {
        return null;
      }

      const summary = {
        allocation: {
          sms: credits.smsCredits,
          email: credits.emailCredits,
          whatsapp: credits.whatsappCredits,
          total: credits.smsCredits + credits.emailCredits + credits.whatsappCredits
        },
        usage: {
          sms: (credits as any).smsUsed || 0,
          email: (credits as any).emailUsed || 0,
          whatsapp: (credits as any).whatsappUsed || 0,
          total: ((credits as any).smsUsed || 0) + ((credits as any).emailUsed || 0) + ((credits as any).whatsappUsed || 0)
        },
        available: {
          sms: credits.smsCredits - ((credits as any).smsUsed || 0),
          email: credits.emailCredits - ((credits as any).emailUsed || 0),
          whatsapp: credits.whatsappCredits - ((credits as any).whatsappUsed || 0),
          total: (credits.smsCredits - ((credits as any).smsUsed || 0)) + (credits.emailCredits - ((credits as any).emailUsed || 0)) + (credits.whatsappCredits - ((credits as any).whatsappUsed || 0))
        },
        transactions: {
          sms: (credits as any).totalSmsTransactions || 0,
          email: (credits as any).totalEmailTransactions || 0,
          whatsapp: (credits as any).totalWhatsappTransactions || 0,
          total: ((credits as any).totalSmsTransactions || 0) + ((credits as any).totalEmailTransactions || 0) + ((credits as any).totalWhatsappTransactions || 0)
        }
      };

      return summary;
    } catch (error) {
      console.error('Error getting credits summary:', error);
      throw new Error('Failed to get credits summary');
    }
  }
}

export default new CreditsService();
