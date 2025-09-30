const express = require('express');
const router = express.Router();
const planService = require('../services/planService');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * Plan Management Routes
 * Supports Plan Master (admin) and My Plan (user) functionality
 */

// =====================================================
// PLAN MASTER (Admin Routes - Instruction 20)
// =====================================================

/**
 * GET /api/plans
 * Get all subscription plans (for admin and user display)
 */
router.get('/', authenticateToken, async (req, res) => {
    try {
        const result = await planService.getAllPlans();
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Subscription plans retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting subscription plans:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * POST /api/plans
 * Create new subscription plan (admin only)
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const adminUserId = req.user.id;
        const { planName, planType, monthlyPrice, currency, features } = req.body;
        
        // Validation
        if (!planName || !planType || monthlyPrice === undefined || !currency) {
            return res.status(400).json({
                success: false,
                error: 'Plan name, type, monthly price, and currency are required'
            });
        }
        
        if (!['free', 'paid', 'premium', 'enterprise'].includes(planType)) {
            return res.status(400).json({
                success: false,
                error: 'Plan type must be free, paid, premium, or enterprise'
            });
        }
        
        if (monthlyPrice < 0) {
            return res.status(400).json({
                success: false,
                error: 'Monthly price must be non-negative'
            });
        }
        
        const result = await planService.createPlan({
            planName,
            planType,
            monthlyPrice,
            currency,
            features: features || {}
        }, adminUserId);
        
        if (result.success) {
            res.status(201).json({
                success: true,
                data: result.data,
                message: 'Subscription plan created successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error creating subscription plan:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * PUT /api/plans/:planId
 * Update subscription plan (admin only)
 */
router.put('/:planId', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { planId } = req.params;
        const adminUserId = req.user.id;
        const { planName, planType, monthlyPrice, currency, features, isActive } = req.body;
        
        // Validation
        if (!planName || !planType || monthlyPrice === undefined || !currency) {
            return res.status(400).json({
                success: false,
                error: 'Plan name, type, monthly price, and currency are required'
            });
        }
        
        if (!['free', 'paid', 'premium', 'enterprise'].includes(planType)) {
            return res.status(400).json({
                success: false,
                error: 'Plan type must be free, paid, premium, or enterprise'
            });
        }
        
        if (monthlyPrice < 0) {
            return res.status(400).json({
                success: false,
                error: 'Monthly price must be non-negative'
            });
        }
        
        const result = await planService.updatePlan(planId, {
            planName,
            planType,
            monthlyPrice,
            currency,
            features: features || {},
            isActive: isActive !== undefined ? isActive : true
        }, adminUserId);
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Subscription plan updated successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error updating subscription plan:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * PUT /api/plans/:planId/pricing
 * Update plan pricing system-wide (Plan Master - Instruction 20)
 */
router.put('/:planId/pricing', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { planId } = req.params;
        const { newPrice } = req.body;
        const adminUserId = req.user.id;
        
        // Validation
        if (newPrice === undefined || newPrice < 0) {
            return res.status(400).json({
                success: false,
                error: 'New price must be non-negative'
            });
        }
        
        const result = await planService.updatePlanPricing(
            planId, 
            newPrice, 
            adminUserId
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Plan pricing updated successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error updating plan pricing:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * GET /api/plans/stats
 * Get plan statistics (admin only)
 */
router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const result = await planService.getPlanStatistics();
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Plan statistics retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting plan statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// =====================================================
// MY PLAN (User Routes - Instruction 19)
// =====================================================

/**
 * GET /api/plans/my-plan
 * Get user's current plan details (My Plan)
 */
router.get('/my-plan', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const result = await planService.getUserPlanDetails(userId);
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'User plan details retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting user plan details:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * GET /api/plans/my-history
 * Get user's subscription history
 */
router.get('/my-history', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { limit = 20, offset = 0 } = req.query;
        
        const result = await planService.getUserSubscriptionHistory(
            userId, 
            parseInt(limit), 
            parseInt(offset)
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Subscription history retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting subscription history:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * POST /api/plans/assign
 * Assign plan to user (admin only)
 */
router.post('/assign', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { userId, planId, autoRenew } = req.body;
        
        // Validation
        if (!userId || !planId) {
            return res.status(400).json({
                success: false,
                error: 'User ID and Plan ID are required'
            });
        }
        
        const result = await planService.assignPlanToUser(
            userId, 
            planId, 
            autoRenew || false
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Plan assigned to user successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error assigning plan to user:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * PUT /api/plans/subscriptions/:subscriptionId/cancel
 * Cancel user subscription
 */
router.put('/subscriptions/:subscriptionId/cancel', authenticateToken, async (req, res) => {
    try {
        const { subscriptionId } = req.params;
        const userId = req.user.id;
        
        const result = await planService.cancelUserSubscription(
            userId, 
            subscriptionId
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Subscription cancelled successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error cancelling subscription:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * PUT /api/plans/subscriptions/:subscriptionId/auto-renew
 * Toggle auto-renew for user subscription
 */
router.put('/subscriptions/:subscriptionId/auto-renew', authenticateToken, async (req, res) => {
    try {
        const { subscriptionId } = req.params;
        const { autoRenew } = req.body;
        const userId = req.user.id;
        
        // Validation
        if (autoRenew === undefined) {
            return res.status(400).json({
                success: false,
                error: 'Auto-renew value is required'
            });
        }
        
        const result = await planService.toggleAutoRenew(
            userId, 
            subscriptionId, 
            autoRenew
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: `Auto-renew ${autoRenew ? 'enabled' : 'disabled'} successfully`
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error toggling auto-renew:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

module.exports = router;
