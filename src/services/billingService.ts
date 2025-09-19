import { pool } from '../db/pg';

export interface BillingPlan {
  id: string;
  name: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  max_users: number;
  max_nfc_tags: number;
  max_customers: number;
  features: Record<string, any>;
  is_active: boolean;
}

export interface Subscription {
  id: string;
  organization_id: string;
  plan_id: string;
  status: 'trial' | 'active' | 'cancelled' | 'expired' | 'past_due';
  billing_cycle: 'monthly' | 'yearly';
  trial_start_date: Date;
  trial_end_date: Date;
  current_period_start?: Date;
  current_period_end?: Date;
  cancel_at_period_end: boolean;
  cancelled_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface SubscriptionStatus {
  is_active: boolean;
  is_trial: boolean;
  trial_days_remaining: number;
  plan_name: string;
  status: string;
}

export interface UsageMetrics {
  users: number;
  nfc_tags: number;
  customers: number;
}

export class BillingService {
  /**
   * Get subscription status for an organization
   */
  static async getSubscriptionStatus(organizationId: string): Promise<SubscriptionStatus | null> {
    try {
      const result = await pool.query(
        'SELECT * FROM app.check_subscription_status($1)',
        [organizationId]
      );
      
      if (result.rows.length === 0) {
        return null;
      }
      
      return result.rows[0];
    } catch (error) {
      console.error('Error getting subscription status:', error);
      throw error;
    }
  }

  /**
   * Get current usage metrics for an organization
   */
  static async getUsageMetrics(organizationId: string): Promise<UsageMetrics> {
    try {
      // Get user count
      const userCountResult = await pool.query(`
        SELECT COUNT(*) as count
        FROM app.organization_members om
        WHERE om.organization_id = $1 AND om.status = 'active'
      `, [organizationId]);

      // Get NFC tags count
      const nfcTagsResult = await pool.query(`
        SELECT COUNT(*) as count
        FROM app.nfc_tags nt
        WHERE nt.organization_id = $1 AND nt.deleted_at IS NULL
      `, [organizationId]);

      // Get customers count (if customers table exists)
      const customersResult = await pool.query(`
        SELECT COUNT(*) as count
        FROM app.customers c
        WHERE c.organization_id = $1 AND c.deleted_at IS NULL
      `, [organizationId]);

      return {
        users: parseInt(userCountResult.rows[0]?.count || '0'),
        nfc_tags: parseInt(nfcTagsResult.rows[0]?.count || '0'),
        customers: parseInt(customersResult.rows[0]?.count || '0')
      };
    } catch (error) {
      console.error('Error getting usage metrics:', error);
      // Return zero counts if tables don't exist yet
      return { users: 0, nfc_tags: 0, customers: 0 };
    }
  }

  /**
   * Check if organization has exceeded plan limits
   */
  static async checkPlanLimits(organizationId: string): Promise<{
    isOverLimit: boolean;
    exceededLimits: string[];
    currentUsage: UsageMetrics;
    planLimits: Partial<BillingPlan>;
  }> {
    try {
      // Get subscription and plan details
      const subscriptionResult = await pool.query(`
        SELECT s.*, bp.*
        FROM app.subscriptions s
        JOIN app.billing_plans bp ON s.plan_id = bp.id
        WHERE s.organization_id = $1
        ORDER BY s.created_at DESC
        LIMIT 1
      `, [organizationId]);

      if (subscriptionResult.rows.length === 0) {
        throw new Error('No subscription found for organization');
      }

      const subscription = subscriptionResult.rows[0];
      const currentUsage = await this.getUsageMetrics(organizationId);
      
      const exceededLimits: string[] = [];
      
      if (currentUsage.users > subscription.max_users) {
        exceededLimits.push('users');
      }
      if (currentUsage.nfc_tags > subscription.max_nfc_tags) {
        exceededLimits.push('nfc_tags');
      }
      if (currentUsage.customers > subscription.max_customers) {
        exceededLimits.push('customers');
      }

      return {
        isOverLimit: exceededLimits.length > 0,
        exceededLimits,
        currentUsage,
        planLimits: {
          max_users: subscription.max_users,
          max_nfc_tags: subscription.max_nfc_tags,
          max_customers: subscription.max_customers
        }
      };
    } catch (error) {
      console.error('Error checking plan limits:', error);
      throw error;
    }
  }

  /**
   * Get all available billing plans
   */
  static async getBillingPlans(): Promise<BillingPlan[]> {
    try {
      const result = await pool.query(`
        SELECT * FROM app.billing_plans
        WHERE is_active = TRUE
        ORDER BY price_monthly ASC
      `);
      
      return result.rows;
    } catch (error) {
      console.error('Error getting billing plans:', error);
      throw error;
    }
  }

  /**
   * Create a new subscription
   */
  static async createSubscription(
    organizationId: string,
    planId: string,
    billingCycle: 'monthly' | 'yearly' = 'monthly'
  ): Promise<Subscription> {
    try {
      const result = await pool.query(`
        INSERT INTO app.subscriptions (
          organization_id, plan_id, status, billing_cycle,
          current_period_start, current_period_end
        )
        VALUES ($1, $2, 'active', $3, NOW(), NOW() + INTERVAL '1 $4')
        RETURNING *
      `, [organizationId, planId, billingCycle, billingCycle]);

      return result.rows[0];
    } catch (error) {
      console.error('Error creating subscription:', error);
      throw error;
    }
  }

  /**
   * Update subscription status
   */
  static async updateSubscriptionStatus(
    subscriptionId: string,
    status: Subscription['status']
  ): Promise<void> {
    try {
      await pool.query(`
        UPDATE app.subscriptions
        SET status = $1, updated_at = NOW()
        WHERE id = $2
      `, [status, subscriptionId]);
    } catch (error) {
      console.error('Error updating subscription status:', error);
      throw error;
    }
  }

  /**
   * Check if organization is in trial period
   */
  static async isInTrialPeriod(organizationId: string): Promise<boolean> {
    try {
      const result = await pool.query(`
        SELECT COUNT(*) as count
        FROM app.subscriptions
        WHERE organization_id = $1 
        AND status = 'trial' 
        AND trial_end_date > NOW()
      `, [organizationId]);

      return parseInt(result.rows[0]?.count || '0') > 0;
    } catch (error) {
      console.error('Error checking trial period:', error);
      return false;
    }
  }

  /**
   * Get trial days remaining
   */
  static async getTrialDaysRemaining(organizationId: string): Promise<number> {
    try {
      const result = await pool.query(`
        SELECT EXTRACT(DAY FROM trial_end_date - NOW())::INTEGER as days_remaining
        FROM app.subscriptions
        WHERE organization_id = $1 
        AND status = 'trial' 
        AND trial_end_date > NOW()
        ORDER BY created_at DESC
        LIMIT 1
      `, [organizationId]);

      return parseInt(result.rows[0]?.days_remaining || '0');
    } catch (error) {
      console.error('Error getting trial days remaining:', error);
      return 0;
    }
  }

  /**
   * Check if organization has access to a feature
   */
  static async hasFeatureAccess(
    organizationId: string,
    featureName: string
  ): Promise<boolean> {
    try {
      const result = await pool.query(`
        SELECT bp.features
        FROM app.subscriptions s
        JOIN app.billing_plans bp ON s.plan_id = bp.id
        WHERE s.organization_id = $1
        ORDER BY s.created_at DESC
        LIMIT 1
      `, [organizationId]);

      if (result.rows.length === 0) {
        return false;
      }

      const features = result.rows[0].features || {};
      return features[featureName] === true;
    } catch (error) {
      console.error('Error checking feature access:', error);
      return false;
    }
  }

  /**
   * Track usage for an organization
   */
  static async trackUsage(
    organizationId: string,
    metricName: string,
    value: number,
    periodStart: Date,
    periodEnd: Date
  ): Promise<void> {
    try {
      await pool.query(`
        INSERT INTO app.usage_tracking (
          organization_id, metric_name, metric_value, period_start, period_end
        )
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (organization_id, metric_name, period_start)
        DO UPDATE SET 
          metric_value = EXCLUDED.metric_value,
          updated_at = NOW()
      `, [organizationId, metricName, value, periodStart, periodEnd]);
    } catch (error) {
      console.error('Error tracking usage:', error);
      throw error;
    }
  }
}
