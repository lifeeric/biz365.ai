const { Pool } = require('pg');
const pool = require('../config/database');

/**
 * Plan Service - Handles subscription plan management
 * Supports Plan Master (admin) and My Plan (user) functionality
 */

class PlanService {
    
    /**
     * Get all subscription plans (for admin and user display)
     */
    async getAllPlans() {
        try {
            const query = `
                SELECT 
                    id,
                    plan_name,
                    plan_type,
                    monthly_price,
                    currency,
                    features,
                    is_active,
                    created_at,
                    updated_at
                FROM subscription_plans
                WHERE is_active = true
                ORDER BY monthly_price ASC;
            `;
            
            const result = await pool.query(query);
            
            return {
                success: true,
                data: result.rows
            };
        } catch (error) {
            console.error('Error getting subscription plans:', error);
            return {
                success: false,
                error: 'Failed to get subscription plans'
            };
        }
    }
    
    /**
     * Get user's current plan details (My Plan - Instruction 19)
     */
    async getUserPlanDetails(userId) {
        try {
            const query = `
                SELECT 
                    sp.id as plan_id,
                    sp.plan_name,
                    sp.plan_type,
                    sp.monthly_price,
                    sp.currency,
                    sp.features,
                    us.subscription_status,
                    us.start_date,
                    us.end_date,
                    us.auto_renew
                FROM user_subscriptions us
                JOIN subscription_plans sp ON us.plan_id = sp.id
                WHERE us.user_id = $1
                AND us.subscription_status = 'active'
                ORDER BY us.start_date DESC
                LIMIT 1;
            `;
            
            const result = await pool.query(query, [userId]);
            
            if (result.rows.length === 0) {
                // User has no active subscription, return default free plan
                const freePlanQuery = `
                    SELECT 
                        id as plan_id,
                        plan_name,
                        plan_type,
                        monthly_price,
                        currency,
                        features
                    FROM subscription_plans
                    WHERE plan_type = 'free' AND is_active = true
                    LIMIT 1;
                `;
                
                const freePlanResult = await pool.query(freePlanQuery);
                
                if (freePlanResult.rows.length > 0) {
                    return {
                        success: true,
                        data: {
                            ...freePlanResult.rows[0],
                            subscription_status: 'active',
                            start_date: null,
                            end_date: null,
                            auto_renew: false
                        }
                    };
                }
                
                return {
                    success: false,
                    error: 'No subscription plan found'
                };
            }
            
            return {
                success: true,
                data: result.rows[0]
            };
        } catch (error) {
            console.error('Error getting user plan details:', error);
            return {
                success: false,
                error: 'Failed to get user plan details'
            };
        }
    }
    
    /**
     * Update plan pricing system-wide (Plan Master - Instruction 20)
     */
    async updatePlanPricing(planId, newPrice, adminUserId) {
        try {
            const query = 'SELECT update_plan_pricing($1, $2, $3)';
            const result = await pool.query(query, [planId, newPrice, adminUserId]);
            
            return {
                success: result.rows[0].update_plan_pricing,
                data: {
                    message: `Plan pricing updated successfully to $${newPrice}/month`,
                    planId: planId,
                    newPrice: newPrice
                }
            };
        } catch (error) {
            console.error('Error updating plan pricing:', error);
            return {
                success: false,
                error: 'Failed to update plan pricing'
            };
        }
    }
    
    /**
     * Create new subscription plan (admin only)
     */
    async createPlan(planData, adminUserId) {
        try {
            const { planName, planType, monthlyPrice, currency, features } = planData;
            
            const query = `
                INSERT INTO subscription_plans (
                    plan_name, plan_type, monthly_price, currency, features, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id, plan_name, plan_type, monthly_price, currency, features;
            `;
            
            const result = await pool.query(query, [planName, planType, monthlyPrice, currency, JSON.stringify(features), adminUserId]);
            
            return {
                success: true,
                data: result.rows[0]
            };
        } catch (error) {
            console.error('Error creating subscription plan:', error);
            return {
                success: false,
                error: 'Failed to create subscription plan'
            };
        }
    }
    
    /**
     * Update subscription plan (admin only)
     */
    async updatePlan(planId, planData, adminUserId) {
        try {
            const { planName, planType, monthlyPrice, currency, features, isActive } = planData;
            
            const query = `
                UPDATE subscription_plans 
                SET 
                    plan_name = $1,
                    plan_type = $2,
                    monthly_price = $3,
                    currency = $4,
                    features = $5,
                    is_active = $6,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $7
                RETURNING id, plan_name, plan_type, monthly_price, currency, features, is_active;
            `;
            
            const result = await pool.query(query, [planName, planType, monthlyPrice, currency, JSON.stringify(features), isActive, planId]);
            
            if (result.rows.length === 0) {
                return {
                    success: false,
                    error: 'Plan not found'
                };
            }
            
            return {
                success: true,
                data: result.rows[0]
            };
        } catch (error) {
            console.error('Error updating subscription plan:', error);
            return {
                success: false,
                error: 'Failed to update subscription plan'
            };
        }
    }
    
    /**
     * Assign plan to user
     */
    async assignPlanToUser(userId, planId, autoRenew = false) {
        try {
            // First, deactivate any existing active subscriptions
            await pool.query(
                'UPDATE user_subscriptions SET subscription_status = \'inactive\' WHERE user_id = $1 AND subscription_status = \'active\'',
                [userId]
            );
            
            // Create new subscription
            const query = `
                INSERT INTO user_subscriptions (user_id, plan_id, auto_renew)
                VALUES ($1, $2, $3)
                RETURNING id, subscription_status, start_date;
            `;
            
            const result = await pool.query(query, [userId, planId, autoRenew]);
            
            return {
                success: true,
                data: result.rows[0]
            };
        } catch (error) {
            console.error('Error assigning plan to user:', error);
            return {
                success: false,
                error: 'Failed to assign plan to user'
            };
        }
    }
    
    /**
     * Get plan statistics (for admin dashboard)
     */
    async getPlanStatistics() {
        try {
            const query = `
                SELECT 
                    sp.plan_name,
                    sp.plan_type,
                    sp.monthly_price,
                    COUNT(us.id) as subscriber_count,
                    SUM(sp.monthly_price) as total_revenue
                FROM subscription_plans sp
                LEFT JOIN user_subscriptions us ON sp.id = us.plan_id AND us.subscription_status = 'active'
                WHERE sp.is_active = true
                GROUP BY sp.id, sp.plan_name, sp.plan_type, sp.monthly_price
                ORDER BY sp.monthly_price ASC;
            `;
            
            const result = await pool.query(query);
            
            return {
                success: true,
                data: result.rows
            };
        } catch (error) {
            console.error('Error getting plan statistics:', error);
            return {
                success: false,
                error: 'Failed to get plan statistics'
            };
        }
    }
    
    /**
     * Get user subscription history
     */
    async getUserSubscriptionHistory(userId, limit = 20, offset = 0) {
        try {
            const query = `
                SELECT 
                    us.id,
                    sp.plan_name,
                    sp.plan_type,
                    sp.monthly_price,
                    sp.currency,
                    us.subscription_status,
                    us.start_date,
                    us.end_date,
                    us.auto_renew,
                    us.created_at
                FROM user_subscriptions us
                JOIN subscription_plans sp ON us.plan_id = sp.id
                WHERE us.user_id = $1
                ORDER BY us.created_at DESC
                LIMIT $2 OFFSET $3;
            `;
            
            const result = await pool.query(query, [userId, limit, offset]);
            
            return {
                success: true,
                data: result.rows
            };
        } catch (error) {
            console.error('Error getting user subscription history:', error);
            return {
                success: false,
                error: 'Failed to get subscription history'
            };
        }
    }
    
    /**
     * Cancel user subscription
     */
    async cancelUserSubscription(userId, subscriptionId) {
        try {
            const query = `
                UPDATE user_subscriptions 
                SET 
                    subscription_status = 'cancelled',
                    end_date = CURRENT_TIMESTAMP,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $1 AND user_id = $2
                RETURNING id, subscription_status, end_date;
            `;
            
            const result = await pool.query(query, [subscriptionId, userId]);
            
            if (result.rows.length === 0) {
                return {
                    success: false,
                    error: 'Subscription not found or access denied'
                };
            }
            
            return {
                success: true,
                data: {
                    message: 'Subscription cancelled successfully',
                    subscription: result.rows[0]
                }
            };
        } catch (error) {
            console.error('Error cancelling subscription:', error);
            return {
                success: false,
                error: 'Failed to cancel subscription'
            };
        }
    }
    
    /**
     * Toggle auto-renew for user subscription
     */
    async toggleAutoRenew(userId, subscriptionId, autoRenew) {
        try {
            const query = `
                UPDATE user_subscriptions 
                SET 
                    auto_renew = $1,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $2 AND user_id = $3 AND subscription_status = 'active'
                RETURNING id, auto_renew;
            `;
            
            const result = await pool.query(query, [autoRenew, subscriptionId, userId]);
            
            if (result.rows.length === 0) {
                return {
                    success: false,
                    error: 'Active subscription not found'
                };
            }
            
            return {
                success: true,
                data: {
                    message: `Auto-renew ${autoRenew ? 'enabled' : 'disabled'} successfully`,
                    subscription: result.rows[0]
                }
            };
        } catch (error) {
            console.error('Error toggling auto-renew:', error);
            return {
                success: false,
                error: 'Failed to toggle auto-renew'
            };
        }
    }
}

module.exports = new PlanService();
