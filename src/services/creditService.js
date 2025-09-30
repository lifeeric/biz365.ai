const { Pool } = require('pg');
const pool = require('../config/database');

/**
 * Credit Service - Handles all credit-related operations
 * Supports Master Credits, pricing configuration, and real-time deduction
 */

class CreditService {
    
    /**
     * Get current credit configuration (Master Credits)
     */
    async getCreditConfiguration() {
        try {
            const query = `
                SELECT config_key, config_value, description, is_active
                FROM credit_system_config
                WHERE config_key IN (
                    'sms_credit_settings',
                    'email_credit_settings', 
                    'whatsapp_credit_settings',
                    'credit_pricing_settings',
                    'default_user_credits'
                )
                AND is_active = true
                ORDER BY config_key;
            `;
            
            const result = await pool.query(query);
            
            const config = {};
            result.rows.forEach(row => {
                config[row.config_key] = row.config_value;
            });
            
            return {
                success: true,
                data: config
            };
        } catch (error) {
            console.error('Error getting credit configuration:', error);
            return {
                success: false,
                error: 'Failed to get credit configuration'
            };
        }
    }
    
    /**
     * Update default credits for all users (Master Credits - Instruction 17)
     */
    async updateDefaultCredits(smsCredits, emailCredits, whatsappCredits, adminUserId) {
        try {
            const query = 'SELECT update_default_credits_for_all_users($1, $2, $3, $4)';
            const result = await pool.query(query, [smsCredits, emailCredits, whatsappCredits, adminUserId]);
            
            return {
                success: true,
                data: {
                    usersUpdated: result.rows[0].update_default_credits_for_all_users,
                    message: `Default credits updated successfully. ${result.rows[0].update_default_credits_for_all_users} users affected.`
                }
            };
        } catch (error) {
            console.error('Error updating default credits:', error);
            return {
                success: false,
                error: 'Failed to update default credits'
            };
        }
    }
    
    /**
     * Update credit pricing configuration (Master Pricing - Instruction 18)
     */
    async updateCreditPricing(channel, priceAt100k, adminUserId) {
        try {
            // Get current pricing config
            const getConfigQuery = 'SELECT config_value FROM credit_system_config WHERE config_key = $1';
            const configResult = await pool.query(getConfigQuery, ['credit_pricing_settings']);
            
            if (configResult.rows.length === 0) {
                return {
                    success: false,
                    error: 'Credit pricing configuration not found'
                };
            }
            
            const currentConfig = configResult.rows[0].config_value;
            const updatedConfig = {
                ...currentConfig,
                [`${channel}_credit_price`]: priceAt100k / 100000,
                [`${channel}_price_at_100k`]: priceAt100k
            };
            
            // Update configuration
            const updateQuery = `
                UPDATE credit_system_config 
                SET config_value = $1, updated_at = CURRENT_TIMESTAMP
                WHERE config_key = 'credit_pricing_settings'
            `;
            
            await pool.query(updateQuery, [JSON.stringify(updatedConfig)]);
            
            return {
                success: true,
                data: {
                    message: `${channel} credit pricing updated successfully`,
                    newPrice: updatedConfig[`${channel}_credit_price`],
                    priceAt100k: priceAt100k
                }
            };
        } catch (error) {
            console.error('Error updating credit pricing:', error);
            return {
                success: false,
                error: 'Failed to update credit pricing'
            };
        }
    }
    
    /**
     * Calculate custom pricing using formula (Instruction 18)
     */
    async calculateCustomPricing(quantity, channel, priceAt100k) {
        try {
            const query = 'SELECT calculate_credit_pricing($1, $2, $3)';
            const result = await pool.query(query, [quantity, channel, priceAt100k]);
            
            return {
                success: true,
                data: {
                    quantity: quantity,
                    channel: channel,
                    priceAt100k: priceAt100k,
                    customPrice: result.rows[0].calculate_credit_pricing,
                    formula: `(${quantity} ÷ 100,000) × $${priceAt100k} = $${result.rows[0].calculate_credit_pricing}`
                }
            };
        } catch (error) {
            console.error('Error calculating custom pricing:', error);
            return {
                success: false,
                error: 'Failed to calculate custom pricing'
            };
        }
    }
    
    /**
     * Get user's current credit balance
     */
    async getUserCredits(userId) {
        try {
            const query = `
                SELECT 
                    u.email,
                    uc.sms_credits,
                    uc.email_credits,
                    uc.whatsapp_credits,
                    (uc.sms_credits + uc.email_credits + uc.whatsapp_credits) as total_credits,
                    uc.updated_at as last_updated
                FROM users u
                LEFT JOIN user_credits uc ON u.id = uc.user_id
                WHERE u.id = $1;
            `;
            
            const result = await pool.query(query, [userId]);
            
            if (result.rows.length === 0) {
                return {
                    success: false,
                    error: 'User not found'
                };
            }
            
            return {
                success: true,
                data: result.rows[0]
            };
        } catch (error) {
            console.error('Error getting user credits:', error);
            return {
                success: false,
                error: 'Failed to get user credits'
            };
        }
    }
    
    /**
     * Get user's credit transaction history
     */
    async getUserCreditHistory(userId, limit = 50, offset = 0) {
        try {
            const query = `
                SELECT 
                    ct.created_at,
                    ct.transaction_type,
                    ct.channel,
                    ct.credits_amount,
                    ct.description,
                    c.title as campaign_title
                FROM credit_transactions ct
                LEFT JOIN campaigns c ON ct.campaign_id = c.id
                WHERE ct.user_id = $1
                ORDER BY ct.created_at DESC
                LIMIT $2 OFFSET $3;
            `;
            
            const result = await pool.query(query, [userId, limit, offset]);
            
            return {
                success: true,
                data: result.rows
            };
        } catch (error) {
            console.error('Error getting credit history:', error);
            return {
                success: false,
                error: 'Failed to get credit history'
            };
        }
    }
    
    /**
     * Deduct credits from user (real-time deduction)
     */
    async deductCredits(userId, channel, messageText = null, campaignId = null) {
        try {
            const query = 'SELECT deduct_user_credits($1, $2, $3, $4)';
            const result = await pool.query(query, [userId, channel, messageText, campaignId]);
            
            return {
                success: result.rows[0].deduct_user_credits,
                message: result.rows[0].deduct_user_credits ? 
                    'Credits deducted successfully' : 
                    'Insufficient credits or deduction failed'
            };
        } catch (error) {
            console.error('Error deducting credits:', error);
            return {
                success: false,
                error: 'Failed to deduct credits'
            };
        }
    }
    
    /**
     * Process credit purchase (Stripe integration)
     */
    async processCreditPurchase(userId, channel, quantity, unitPrice, totalAmount, paymentMethod = 'stripe', stripePaymentIntentId = null) {
        try {
            const query = 'SELECT process_credit_purchase($1, $2, $3, $4, $5, $6, $7)';
            const result = await pool.query(query, [userId, channel, quantity, unitPrice, totalAmount, paymentMethod, stripePaymentIntentId]);
            
            return {
                success: true,
                data: {
                    purchaseId: result.rows[0].process_credit_purchase,
                    message: 'Credit purchase processed successfully'
                }
            };
        } catch (error) {
            console.error('Error processing credit purchase:', error);
            return {
                success: false,
                error: 'Failed to process credit purchase'
            };
        }
    }
    
    /**
     * Complete credit purchase (after successful payment)
     */
    async completeCreditPurchase(purchaseId, transactionId = null) {
        try {
            const query = 'SELECT complete_credit_purchase($1, $2)';
            const result = await pool.query(query, [purchaseId, transactionId]);
            
            return {
                success: result.rows[0].complete_credit_purchase,
                message: result.rows[0].complete_credit_purchase ? 
                    'Credit purchase completed successfully' : 
                    'Credit purchase completion failed'
            };
        } catch (error) {
            console.error('Error completing credit purchase:', error);
            return {
                success: false,
                error: 'Failed to complete credit purchase'
            };
        }
    }
    
    /**
     * Get credit usage statistics (for admin dashboard)
     */
    async getCreditUsageStats(days = 30) {
        try {
            const query = `
                SELECT 
                    channel,
                    SUM(credits_amount) as total_credits_consumed,
                    COUNT(*) as total_transactions,
                    AVG(credits_amount) as avg_credits_per_transaction
                FROM credit_transactions
                WHERE transaction_type = 'deduction'
                AND created_at >= CURRENT_DATE - INTERVAL '${days} days'
                GROUP BY channel
                ORDER BY total_credits_consumed DESC;
            `;
            
            const result = await pool.query(query);
            
            return {
                success: true,
                data: result.rows
            };
        } catch (error) {
            console.error('Error getting credit usage stats:', error);
            return {
                success: false,
                error: 'Failed to get credit usage statistics'
            };
        }
    }
}

module.exports = new CreditService();
