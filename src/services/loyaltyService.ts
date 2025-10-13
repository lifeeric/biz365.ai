/**
 * Loyalty Service - Comprehensive loyalty tracking and management
 * Handles loyalty point calculations, mobile number tracking, and real-time updates
 */

import { Pool } from 'pg';
import { pool } from '../db/database';

export interface LoyaltyProgram {
  id: string;
  organizationId: string;
  programName: string;
  programDescription: string;
  isActive: boolean;
  pointsPerDollar: number;
  dollarPerPoint: number;
  minPurchaseAmount: number;
  maxPointsPerTransaction: number;
  minPointsToRedeem: number;
  pointsExpireDays: number;
  autoExpireEnabled: boolean;
  enableTiers: boolean;
  tierCalculationMethod: 'points' | 'spend' | 'frequency';
  createdAt: Date;
  updatedAt: Date;
}

export interface LoyaltyTier {
  id: string;
  loyaltyProgramId: string;
  tierName: string;
  tierLevel: number;
  tierColor: string;
  minPoints: number;
  minSpend: number;
  minTransactions: number;
  bonusMultiplier: number;
  specialBenefits: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerLoyaltyBalance {
  id: string;
  organizationId: string;
  customerId: string;
  loyaltyProgramId: string;
  customerMobile: string;
  currentPoints: number;
  lifetimePointsEarned: number;
  lifetimePointsRedeemed: number;
  pendingPoints: number;
  expiredPoints: number;
  lifetimeSpendUsd: number;
  lastPurchaseAmountUsd: number;
  averagePurchaseUsd: number;
  totalTransactions: number;
  firstPurchaseAt: Date | null;
  lastPurchaseAt: Date | null;
  lastPointsEarnedAt: Date | null;
  lastPointsRedeemedAt: Date | null;
  currentTierId: string | null;
  tierQualifiedAt: Date | null;
  nextTierPointsNeeded: number;
  isActive: boolean;
  isBlocked: boolean;
  blockReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoyaltyTransaction {
  id: string;
  organizationId: string;
  customerId: string;
  loyaltyBalanceId: string;
  transactionType: 'earn' | 'redeem' | 'expire' | 'adjust' | 'bonus' | 'refund';
  transactionSource: string;
  pointsAmount: number;
  pointsBefore: number;
  pointsAfter: number;
  purchaseAmountUsd: number;
  conversionRate: number;
  referenceId: string | null;
  referenceType: string | null;
  description: string | null;
  metadata: any;
  expiresAt: Date | null;
  status: 'pending' | 'completed' | 'cancelled' | 'failed';
  transactionDate: Date;
  createdAt: Date;
}

export interface LoyaltyRule {
  id: string;
  organizationId: string;
  loyaltyProgramId: string;
  ruleName: string;
  ruleDescription: string | null;
  ruleType: 'purchase' | 'feedback' | 'campaign' | 'referral' | 'birthday' | 'anniversary';
  minPurchaseAmount: number;
  minPointsRequired: number;
  categoryFilter: string[] | null;
  pointsMultiplier: number;
  bonusPoints: number;
  maxBonusPerTransaction: number;
  isActive: boolean;
  validFrom: Date;
  validUntil: Date | null;
  maxUsesPerCustomer: number;
  maxUsesTotal: number;
  currentUses: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoyaltyCalculationResult {
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
  multiplier: number;
  appliedRules: string[];
  tierBonus: number;
}

export class LoyaltyService {
  private static readonly DEFAULT_POINTS_PER_DOLLAR = 1.0;
  private static readonly DEFAULT_DOLLAR_PER_POINT = 0.01;
  private static readonly DEFAULT_MIN_PURCHASE = 1.0;
  private static readonly DEFAULT_MAX_POINTS_PER_TRANSACTION = 1000;

  /**
   * Get or create loyalty program for organization
   */
  static async getLoyaltyProgram(organizationId: string): Promise<LoyaltyProgram> {
    try {
      const query = `
        SELECT * FROM app.loyalty_programs
        WHERE organization_id = $1 AND is_active = true
        ORDER BY created_at ASC
        LIMIT 1
      `;
      
      const result = await pool.query(query, [organizationId]);
      
      if (result.rows.length > 0) {
        return result.rows[0];
      }
      
      // Create default loyalty program if none exists
      return await this.createDefaultLoyaltyProgram(organizationId);
    } catch (error) {
      console.error('Error getting loyalty program:', error);
      throw new Error('Failed to get loyalty program');
    }
  }

  /**
   * Create default loyalty program for organization
   */
  private static async createDefaultLoyaltyProgram(organizationId: string): Promise<LoyaltyProgram> {
    try {
      const query = `
        INSERT INTO app.loyalty_programs (
          organization_id,
          program_name,
          program_description,
          points_per_dollar,
          dollar_per_point,
          min_purchase_amount,
          max_points_per_transaction,
          min_points_to_redeem,
          points_expire_days,
          auto_expire_enabled,
          enable_tiers,
          tier_calculation_method
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
        )
        RETURNING *
      `;
      
      const values = [
        organizationId,
        'Biz365 Loyalty Program',
        'Default loyalty program for Biz365 customers',
        this.DEFAULT_POINTS_PER_DOLLAR,
        this.DEFAULT_DOLLAR_PER_POINT,
        this.DEFAULT_MIN_PURCHASE,
        this.DEFAULT_MAX_POINTS_PER_TRANSACTION,
        100, // Min points to redeem
        365, // Points expire after 1 year
        true, // Auto expire enabled
        true, // Enable tiers
        'points' // Tier calculation method
      ];
      
      const result = await pool.query(query, values);
      
      // Create default tiers
      await this.createDefaultTiers(result.rows[0].id);
      
      return result.rows[0];
    } catch (error) {
      console.error('Error creating default loyalty program:', error);
      throw new Error('Failed to create loyalty program');
    }
  }

  /**
   * Create default loyalty tiers
   */
  private static async createDefaultTiers(loyaltyProgramId: string): Promise<void> {
    try {
      const tiers = [
        { name: 'Bronze', level: 1, color: '#CD7F32', minPoints: 0, multiplier: 1.0, benefits: ['Welcome bonus', 'Basic rewards'] },
        { name: 'Silver', level: 2, color: '#C0C0C0', minPoints: 1000, multiplier: 1.2, benefits: ['20% bonus points', 'Priority support'] },
        { name: 'Gold', level: 3, color: '#FFD700', minPoints: 5000, multiplier: 1.5, benefits: ['50% bonus points', 'Exclusive offers', 'Free shipping'] },
        { name: 'VIP', level: 4, color: '#8B4513', minPoints: 15000, multiplier: 2.0, benefits: ['100% bonus points', 'Personal manager', 'Early access', 'Special events'] }
      ];
      
      for (const tier of tiers) {
        await pool.query(`
          INSERT INTO app.loyalty_tiers (
            loyalty_program_id, tier_name, tier_level, tier_color,
            min_points, bonus_multiplier, special_benefits
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          loyaltyProgramId,
          tier.name,
          tier.level,
          tier.color,
          tier.minPoints,
          tier.multiplier,
          tier.benefits
        ]);
      }
    } catch (error) {
      console.error('Error creating default tiers:', error);
      throw new Error('Failed to create loyalty tiers');
    }
  }

  /**
   * Get or create customer loyalty balance
   */
  static async getCustomerLoyaltyBalance(
    organizationId: string, 
    customerId: string, 
    customerMobile: string
  ): Promise<CustomerLoyaltyBalance> {
    try {
      // First try to find existing balance
      const query = `
        SELECT * FROM app.customer_loyalty_balances
        WHERE organization_id = $1 AND customer_mobile = $2
        LIMIT 1
      `;
      
      const result = await pool.query(query, [organizationId, customerMobile]);
      
      if (result.rows.length > 0) {
        return result.rows[0];
      }
      
      // Create new loyalty balance
      const loyaltyProgram = await this.getLoyaltyProgram(organizationId);
      
      const insertQuery = `
        INSERT INTO app.customer_loyalty_balances (
          organization_id,
          customer_id,
          loyalty_program_id,
          customer_mobile,
          current_points,
          lifetime_points_earned,
          lifetime_points_redeemed,
          pending_points,
          expired_points,
          lifetime_spend_usd,
          last_purchase_amount_usd,
          average_purchase_usd,
          total_transactions,
          is_active,
          is_blocked
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
        )
        RETURNING *
      `;
      
      const values = [
        organizationId,
        customerId,
        loyaltyProgram.id,
        customerMobile,
        0, // current_points
        0, // lifetime_points_earned
        0, // lifetime_points_redeemed
        0, // pending_points
        0, // expired_points
        0, // lifetime_spend_usd
        0, // last_purchase_amount_usd
        0, // average_purchase_usd
        0, // total_transactions
        true, // is_active
        false // is_blocked
      ];
      
      const insertResult = await pool.query(insertQuery, values);
      return insertResult.rows[0];
    } catch (error) {
      console.error('Error getting customer loyalty balance:', error);
      throw new Error('Failed to get customer loyalty balance');
    }
  }

  /**
   * Calculate loyalty points for a purchase
   */
  static async calculateLoyaltyPoints(
    organizationId: string,
    customerId: string,
    customerMobile: string,
    purchaseAmountUsd: number,
    transactionSource: string = 'pos_purchase',
    referenceId?: string,
    referenceType?: string
  ): Promise<LoyaltyCalculationResult> {
    try {
      const loyaltyProgram = await this.getLoyaltyProgram(organizationId);
      const loyaltyBalance = await this.getCustomerLoyaltyBalance(organizationId, customerId, customerMobile);
      
      // Check minimum purchase amount
      if (purchaseAmountUsd < loyaltyProgram.minPurchaseAmount) {
        return {
          basePoints: 0,
          bonusPoints: 0,
          totalPoints: 0,
          multiplier: 1.0,
          appliedRules: [],
          tierBonus: 0
        };
      }
      
      // Calculate base points
      let basePoints = Math.floor(purchaseAmountUsd * loyaltyProgram.pointsPerDollar);
      
      // Apply maximum points per transaction limit
      if (basePoints > loyaltyProgram.maxPointsPerTransaction) {
        basePoints = loyaltyProgram.maxPointsPerTransaction;
      }
      
      // Get applicable rules
      const rules = await this.getApplicableRules(organizationId, loyaltyProgram.id, purchaseAmountUsd);
      
      // Calculate bonus points from rules
      let bonusPoints = 0;
      const appliedRules: string[] = [];
      
      for (const rule of rules) {
        if (rule.bonusPoints > 0) {
          bonusPoints += rule.bonusPoints;
          appliedRules.push(rule.ruleName);
        }
        
        if (rule.pointsMultiplier > 1.0) {
          basePoints = Math.floor(basePoints * rule.pointsMultiplier);
          appliedRules.push(`${rule.ruleName} (${rule.pointsMultiplier}x multiplier)`);
        }
      }
      
      // Get tier bonus
      const tierBonus = await this.calculateTierBonus(loyaltyBalance, basePoints);
      
      const totalPoints = basePoints + bonusPoints + tierBonus;
      
      return {
        basePoints,
        bonusPoints,
        totalPoints,
        multiplier: loyaltyProgram.pointsPerDollar,
        appliedRules,
        tierBonus
      };
    } catch (error) {
      console.error('Error calculating loyalty points:', error);
      throw new Error('Failed to calculate loyalty points');
    }
  }

  /**
   * Award loyalty points to customer
   */
  static async awardLoyaltyPoints(
    organizationId: string,
    customerId: string,
    customerMobile: string,
    purchaseAmountUsd: number,
    transactionSource: string = 'pos_purchase',
    referenceId?: string,
    referenceType?: string,
    description?: string
  ): Promise<LoyaltyTransaction> {
    try {
      const calculation = await this.calculateLoyaltyPoints(
        organizationId,
        customerId,
        customerMobile,
        purchaseAmountUsd,
        transactionSource,
        referenceId,
        referenceType
      );
      
      if (calculation.totalPoints === 0) {
        throw new Error('No points to award for this transaction');
      }
      
      const loyaltyBalance = await this.getCustomerLoyaltyBalance(organizationId, customerId, customerMobile);
      const loyaltyProgram = await this.getLoyaltyProgram(organizationId);
      
      // Calculate expiration date
      const expiresAt = loyaltyProgram.autoExpireEnabled 
        ? new Date(Date.now() + (loyaltyProgram.pointsExpireDays * 24 * 60 * 60 * 1000))
        : null;
      
      // Create loyalty transaction
      const transactionQuery = `
        INSERT INTO app.loyalty_transactions (
          organization_id,
          customer_id,
          loyalty_balance_id,
          transaction_type,
          transaction_source,
          points_amount,
          points_before,
          points_after,
          purchase_amount_usd,
          conversion_rate,
          reference_id,
          reference_type,
          description,
          expires_at,
          status
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
        )
        RETURNING *
      `;
      
      const values = [
        organizationId,
        customerId,
        loyaltyBalance.id,
        'earn',
        transactionSource,
        calculation.totalPoints,
        loyaltyBalance.currentPoints,
        loyaltyBalance.currentPoints + calculation.totalPoints,
        purchaseAmountUsd,
        loyaltyProgram.pointsPerDollar,
        referenceId || null,
        referenceType || null,
        description || `Earned ${calculation.totalPoints} points for $${purchaseAmountUsd} purchase`,
        expiresAt,
        'completed'
      ];
      
      const transactionResult = await pool.query(transactionQuery, values);
      
      // Update loyalty balance
      await pool.query(`
        UPDATE app.customer_loyalty_balances
        SET 
          current_points = current_points + $1,
          lifetime_points_earned = lifetime_points_earned + $1,
          lifetime_spend_usd = lifetime_spend_usd + $2,
          last_purchase_amount_usd = $2,
          total_transactions = total_transactions + 1,
          average_purchase_usd = (lifetime_spend_usd + $2) / (total_transactions + 1),
          updated_at = NOW()
        WHERE id = $3
      `, [calculation.totalPoints, purchaseAmountUsd, loyaltyBalance.id]);
      
      // Update tier if needed
      await this.updateCustomerTier(organizationId, customerId, customerMobile);
      
      return transactionResult.rows[0];
    } catch (error) {
      console.error('Error awarding loyalty points:', error);
      throw new Error('Failed to award loyalty points');
    }
  }

  /**
   * Get applicable loyalty rules
   */
  private static async getApplicableRules(
    organizationId: string,
    loyaltyProgramId: string,
    purchaseAmountUsd: number
  ): Promise<LoyaltyRule[]> {
    try {
      const query = `
        SELECT * FROM app.loyalty_rules
        WHERE organization_id = $1 
        AND loyalty_program_id = $2
        AND is_active = true
        AND min_purchase_amount <= $3
        AND (valid_until IS NULL OR valid_until > NOW())
        AND (max_uses_total = 0 OR current_uses < max_uses_total)
        ORDER BY min_purchase_amount DESC, bonus_points DESC
      `;
      
      const result = await pool.query(query, [organizationId, loyaltyProgramId, purchaseAmountUsd]);
      return result.rows;
    } catch (error) {
      console.error('Error getting applicable rules:', error);
      return [];
    }
  }

  /**
   * Calculate tier bonus
   */
  private static async calculateTierBonus(
    loyaltyBalance: CustomerLoyaltyBalance,
    basePoints: number
  ): Promise<number> {
    try {
      if (!loyaltyBalance.currentTierId) {
        return 0;
      }
      
      const tierQuery = `
        SELECT bonus_multiplier FROM app.loyalty_tiers
        WHERE id = $1
      `;
      
      const tierResult = await pool.query(tierQuery, [loyaltyBalance.currentTierId]);
      
      if (tierResult.rows.length === 0) {
        return 0;
      }
      
      const multiplier = tierResult.rows[0].bonus_multiplier;
      if (multiplier <= 1.0) {
        return 0;
      }
      
      return Math.floor(basePoints * (multiplier - 1.0));
    } catch (error) {
      console.error('Error calculating tier bonus:', error);
      return 0;
    }
  }

  /**
   * Update customer tier based on points/spend
   */
  public static async updateCustomerTier(
    organizationId: string,
    customerId: string,
    customerMobile: string
  ): Promise<void> {
    try {
      const loyaltyBalance = await this.getCustomerLoyaltyBalance(organizationId, customerId, customerMobile);
      const loyaltyProgram = await this.getLoyaltyProgram(organizationId);
      
      if (!loyaltyProgram.enableTiers) {
        return;
      }
      
      // Get all tiers ordered by level
      const tiersQuery = `
        SELECT * FROM app.loyalty_tiers
        WHERE loyalty_program_id = $1
        ORDER BY tier_level ASC
      `;
      
      const tiersResult = await pool.query(tiersQuery, [loyaltyProgram.id]);
      const tiers = tiersResult.rows;
      
      // Find the highest tier the customer qualifies for
      let newTierId = null;
      let nextTierPointsNeeded = 0;
      
      for (let i = tiers.length - 1; i >= 0; i--) {
        const tier = tiers[i];
        
        let qualifies = false;
        
        switch (loyaltyProgram.tierCalculationMethod) {
          case 'points':
            qualifies = loyaltyBalance.lifetimePointsEarned >= tier.minPoints;
            break;
          case 'spend':
            qualifies = loyaltyBalance.lifetimeSpendUsd >= tier.minSpend;
            break;
          case 'frequency':
            qualifies = loyaltyBalance.totalTransactions >= tier.minTransactions;
            break;
        }
        
        if (qualifies) {
          newTierId = tier.id;
          break;
        }
      }
      
      // Calculate next tier points needed
      if (newTierId && tiers.length > 0) {
        const currentTierIndex = tiers.findIndex(t => t.id === newTierId);
        if (currentTierIndex < tiers.length - 1) {
          const nextTier = tiers[currentTierIndex + 1];
          switch (loyaltyProgram.tierCalculationMethod) {
            case 'points':
              nextTierPointsNeeded = nextTier.minPoints - loyaltyBalance.lifetimePointsEarned;
              break;
            case 'spend':
              nextTierPointsNeeded = Math.ceil((nextTier.minSpend - loyaltyBalance.lifetimeSpendUsd) * loyaltyProgram.pointsPerDollar);
              break;
            case 'frequency':
              nextTierPointsNeeded = Math.ceil((nextTier.minTransactions - loyaltyBalance.totalTransactions) * loyaltyProgram.pointsPerDollar);
              break;
          }
        }
      }
      
      // Update tier if changed
      if (newTierId !== loyaltyBalance.currentTierId) {
        await pool.query(`
          UPDATE app.customer_loyalty_balances
          SET 
            current_tier_id = $1,
            tier_qualified_at = NOW(),
            next_tier_points_needed = $2,
            updated_at = NOW()
          WHERE id = $3
        `, [newTierId, nextTierPointsNeeded, loyaltyBalance.id]);
      } else {
        await pool.query(`
          UPDATE app.customer_loyalty_balances
          SET 
            next_tier_points_needed = $1,
            updated_at = NOW()
          WHERE id = $2
        `, [nextTierPointsNeeded, loyaltyBalance.id]);
      }
    } catch (error) {
      console.error('Error updating customer tier:', error);
    }
  }

  /**
   * Search customers by mobile number
   */
  static async searchCustomersByMobile(
    organizationId: string,
    mobileNumber: string
  ): Promise<CustomerLoyaltyBalance[]> {
    try {
      // Format mobile number to US format
      const formattedMobile = this.formatUSPhone(mobileNumber);
      
      const query = `
        SELECT 
          clb.*,
          c.firstname,
          c.lastname,
          c.email,
          lt.tier_name,
          lt.tier_color,
          lt.bonus_multiplier
        FROM app.customer_loyalty_balances clb
        JOIN app.customers c ON clb.customer_id = c.id
        LEFT JOIN app.loyalty_tiers lt ON clb.current_tier_id = lt.id
        WHERE clb.organization_id = $1 
        AND clb.customer_mobile = $2
        AND clb.is_active = true
        ORDER BY clb.updated_at DESC
      `;
      
      const result = await pool.query(query, [organizationId, formattedMobile]);
      return result.rows;
    } catch (error) {
      console.error('Error searching customers by mobile:', error);
      throw new Error('Failed to search customers by mobile');
    }
  }

  /**
   * Get customer loyalty history
   */
  static async getCustomerLoyaltyHistory(
    organizationId: string,
    customerMobile: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<LoyaltyTransaction[]> {
    try {
      const query = `
        SELECT 
          lt.*,
          c.firstname,
          c.lastname
        FROM app.loyalty_transactions lt
        JOIN app.customer_loyalty_balances clb ON lt.loyalty_balance_id = clb.id
        JOIN app.customers c ON lt.customer_id = c.id
        WHERE clb.organization_id = $1 
        AND clb.customer_mobile = $2
        ORDER BY lt.transaction_date DESC
        LIMIT $3 OFFSET $4
      `;
      
      const result = await pool.query(query, [organizationId, customerMobile, limit, offset]);
      return result.rows;
    } catch (error) {
      console.error('Error getting customer loyalty history:', error);
      throw new Error('Failed to get customer loyalty history');
    }
  }

  /**
   * Format phone number to US format
   */
  private static formatUSPhone(phone: string): string {
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    
    // If it starts with 1, keep it
    if (digits.startsWith('1') && digits.length === 11) {
      return `+${digits}`;
    }
    
    // If it's 10 digits, add +1
    if (digits.length === 10) {
      return `+1${digits}`;
    }
    
    // If it's already formatted, return as is
    if (phone.startsWith('+1')) {
      return phone;
    }
    
    // Default: assume it needs +1 prefix
    return `+1${digits}`;
  }

  /**
   * Get loyalty statistics for organization
   */
  static async getLoyaltyStatistics(organizationId: string): Promise<any> {
    try {
      const query = `
        SELECT 
          COUNT(DISTINCT clb.customer_id) as total_customers,
          COUNT(DISTINCT CASE WHEN clb.current_points > 0 THEN clb.customer_id END) as active_customers,
          SUM(clb.current_points) as total_points_outstanding,
          SUM(clb.lifetime_points_earned) as total_points_earned,
          SUM(clb.lifetime_points_redeemed) as total_points_redeemed,
          SUM(clb.lifetime_spend_usd) as total_spend_usd,
          AVG(clb.lifetime_spend_usd) as avg_spend_per_customer,
          COUNT(DISTINCT CASE WHEN clb.current_tier_id IS NOT NULL THEN clb.customer_id END) as tiered_customers
        FROM app.customer_loyalty_balances clb
        WHERE clb.organization_id = $1
        AND clb.is_active = true
      `;
      
      const result = await pool.query(query, [organizationId]);
      return result.rows[0];
    } catch (error) {
      console.error('Error getting loyalty statistics:', error);
      throw new Error('Failed to get loyalty statistics');
    }
  }
}

export default LoyaltyService;