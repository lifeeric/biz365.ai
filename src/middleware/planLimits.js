const { pool } = require('../config/database');

/**
 * Plan Limits Middleware
 * Instruction 22: Free Plan Limits, Branding, and WhatsApp Rules
 */

/**
 * Check if user has sufficient credits for the operation
 */
const checkCredits = async (userId, channel, messageText = null, batchSize = 1) => {
    try {
        // Get user's current credits
        const creditsQuery = `
            SELECT sms_credits, email_credits, whatsapp_credits 
            FROM user_credits 
            WHERE user_id = $1
        `;
        const creditsResult = await pool.query(creditsQuery, [userId]);
        
        if (creditsResult.rows.length === 0) {
            return {
                success: false,
                error: 'User credits not found',
                upgradeRequired: true
            };
        }

        const userCredits = creditsResult.rows[0];
        
        // Get credit consumption rules
        const configQuery = `
            SELECT config_value 
            FROM credit_system_config 
            WHERE config_key = $1 AND is_active = true
        `;
        
        let requiredCredits = 0;
        
        switch (channel) {
            case 'sms':
                const smsConfig = await pool.query(configQuery, ['sms_credit_settings']);
                const smsSettings = smsConfig.rows[0]?.config_value || { chars_per_credit: 50, credits_per_use: 1 };
                
                requiredCredits = smsSettings.credits_per_use || 1;
                if (messageText) {
                    const additionalCredits = Math.ceil(messageText.length / (smsSettings.chars_per_credit || 50));
                    requiredCredits += additionalCredits - 1; // -1 because we already counted the base credit
                }
                
                if (userCredits.sms_credits < requiredCredits * batchSize) {
                    return {
                        success: false,
                        error: 'Insufficient SMS credits',
                        upgradeRequired: true,
                        required: requiredCredits * batchSize,
                        available: userCredits.sms_credits
                    };
                }
                break;
                
            case 'email':
                const emailConfig = await pool.query(configQuery, ['email_credit_settings']);
                const emailSettings = emailConfig.rows[0]?.config_value || { credits_per_use: 1 };
                
                requiredCredits = emailSettings.credits_per_use || 1;
                
                if (userCredits.email_credits < requiredCredits * batchSize) {
                    return {
                        success: false,
                        error: 'Insufficient Email credits',
                        upgradeRequired: true,
                        required: requiredCredits * batchSize,
                        available: userCredits.email_credits
                    };
                }
                break;
                
            case 'whatsapp':
                const whatsappConfig = await pool.query(configQuery, ['whatsapp_credit_settings']);
                const whatsappSettings = whatsappConfig.rows[0]?.config_value || { credits_per_use: 1 };
                
                requiredCredits = whatsappSettings.credits_per_use || 1;
                
                if (userCredits.whatsapp_credits < requiredCredits * batchSize) {
                    return {
                        success: false,
                        error: 'Insufficient WhatsApp credits',
                        upgradeRequired: true,
                        required: requiredCredits * batchSize,
                        available: userCredits.whatsapp_credits
                    };
                }
                break;
                
            default:
                return {
                    success: false,
                    error: 'Invalid channel',
                    upgradeRequired: false
                };
        }

        return {
            success: true,
            requiredCredits: requiredCredits * batchSize,
            availableCredits: userCredits[`${channel}_credits`]
        };

    } catch (error) {
        console.error('Error checking credits:', error);
        return {
            success: false,
            error: 'Failed to check credits',
            upgradeRequired: false
        };
    }
};

/**
 * Check WhatsApp batch limits for free users
 */
const checkWhatsAppBatchLimit = async (userId, batchSize) => {
    try {
        // Get user's subscription plan
        const planQuery = `
            SELECT sp.plan_type 
            FROM user_subscriptions us
            JOIN subscription_plans sp ON us.plan_id = sp.id
            WHERE us.user_id = $1 AND us.subscription_status = 'active'
        `;
        
        const planResult = await pool.query(planQuery, [userId]);
        
        if (planResult.rows.length === 0) {
            // Default to free plan if no subscription found
            const defaultPlan = 'free';
            return {
                success: defaultPlan !== 'free' || batchSize <= 20,
                error: defaultPlan === 'free' && batchSize > 20 ? 'WhatsApp batch limit exceeded' : null,
                upgradeRequired: defaultPlan === 'free' && batchSize > 20,
                limit: 20,
                requested: batchSize
            };
        }

        const planType = planResult.rows[0].plan_type;
        
        // Free users have a 20 message batch limit
        if (planType === 'free' && batchSize > 20) {
            return {
                success: false,
                error: 'WhatsApp batch limit exceeded for free plan',
                upgradeRequired: true,
                limit: 20,
                requested: batchSize
            };
        }

        return {
            success: true,
            limit: planType === 'free' ? 20 : Infinity,
            requested: batchSize
        };

    } catch (error) {
        console.error('Error checking WhatsApp batch limit:', error);
        return {
            success: false,
            error: 'Failed to check WhatsApp batch limit',
            upgradeRequired: false
        };
    }
};

/**
 * Get user's plan type
 */
const getUserPlanType = async (userId) => {
    try {
        const planQuery = `
            SELECT sp.plan_type 
            FROM user_subscriptions us
            JOIN subscription_plans sp ON us.plan_id = sp.id
            WHERE us.user_id = $1 AND us.subscription_status = 'active'
        `;
        
        const result = await pool.query(planQuery, [userId]);
        
        if (result.rows.length === 0) {
            return 'free'; // Default to free plan
        }

        return result.rows[0].plan_type;

    } catch (error) {
        console.error('Error getting user plan type:', error);
        return 'free'; // Default to free plan on error
    }
};

/**
 * Check if user should have Biz365 branding
 */
const requiresBiz365Branding = async (userId) => {
    try {
        const planType = await getUserPlanType(userId);
        
        // Free users get Biz365 branding
        return planType === 'free';

    } catch (error) {
        console.error('Error checking branding requirement:', error);
        return true; // Default to Biz365 branding on error
    }
};

/**
 * Apply Biz365 branding to campaign content
 */
const applyBiz365Branding = (content, channel) => {
    const branding = {
        sms: '\n\nPowered by Biz365',
        email: '<br><br><small>Powered by <a href="https://biz365.ai">Biz365</a></small>',
        whatsapp: '\n\n_Powered by Biz365_'
    };

    // Add branding if not already present
    if (!content.includes('Biz365') && !content.includes('biz365')) {
        return content + (branding[channel] || branding.sms);
    }

    return content;
};

/**
 * Middleware to check plan limits before campaign operations
 */
const checkPlanLimits = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { channel, messageText, batchSize = 1 } = req.body;

        // Check credits
        const creditCheck = await checkCredits(userId, channel, messageText, batchSize);
        if (!creditCheck.success) {
            return res.status(400).json({
                success: false,
                error: creditCheck.error,
                upgradeRequired: creditCheck.upgradeRequired,
                details: {
                    required: creditCheck.required,
                    available: creditCheck.available,
                    limit: creditCheck.limit,
                    requested: creditCheck.requested
                },
                upgradeMessage: 'Upgrade to Pro ($100/mo) to continue'
            });
        }

        // Check WhatsApp batch limits if applicable
        if (channel === 'whatsapp') {
            const batchCheck = await checkWhatsAppBatchLimit(userId, batchSize);
            if (!batchCheck.success) {
                return res.status(400).json({
                    success: false,
                    error: batchCheck.error,
                    upgradeRequired: batchCheck.upgradeRequired,
                    details: {
                        limit: batchCheck.limit,
                        requested: batchCheck.requested
                    },
                    upgradeMessage: 'Upgrade to Pro ($100/mo) to send larger batches'
                });
            }
        }

        // Add plan info to request
        req.userPlanType = await getUserPlanType(userId);
        req.requiresBranding = await requiresBiz365Branding(userId);
        req.creditInfo = creditCheck;

        next();

    } catch (error) {
        console.error('Error in plan limits middleware:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to check plan limits'
        });
    }
};

/**
 * Middleware to apply branding for free users
 */
const applyBranding = (req, res, next) => {
    try {
        if (req.requiresBranding && req.body.content) {
            req.body.content = applyBiz365Branding(req.body.content, req.body.channel);
        }
        next();
    } catch (error) {
        console.error('Error applying branding:', error);
        next(); // Continue without branding on error
    }
};

module.exports = {
    checkCredits,
    checkWhatsAppBatchLimit,
    getUserPlanType,
    requiresBiz365Branding,
    applyBiz365Branding,
    checkPlanLimits,
    applyBranding
};
