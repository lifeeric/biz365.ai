const express = require('express');
const router = express.Router();
const creditService = require('../services/creditService');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * Credit Management Routes
 * Supports Master Credits, pricing configuration, and user credit operations
 */

// =====================================================
// MASTER CREDITS (Admin Routes - Instruction 17)
// =====================================================

/**
 * GET /api/credits/config
 * Get current credit configuration (Master Credits)
 */
router.get('/config', authenticateToken, async (req, res) => {
    try {
        const result = await creditService.getCreditConfiguration();
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Credit configuration retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error in credit config route:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * PUT /api/credits/config/defaults
 * Update default credits for all users (Master Credits)
 */
router.put('/config/defaults', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { smsCredits, emailCredits, whatsappCredits } = req.body;
        const adminUserId = req.user.id;
        
        // Validation
        if (!smsCredits || !emailCredits || !whatsappCredits) {
            return res.status(400).json({
                success: false,
                error: 'SMS, Email, and WhatsApp credits are required'
            });
        }
        
        if (smsCredits < 0 || emailCredits < 0 || whatsappCredits < 0) {
            return res.status(400).json({
                success: false,
                error: 'Credit values must be non-negative'
            });
        }
        
        const result = await creditService.updateDefaultCredits(
            smsCredits, 
            emailCredits, 
            whatsappCredits, 
            adminUserId
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Default credits updated successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error updating default credits:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * PUT /api/credits/config/pricing
 * Update credit pricing configuration (Master Pricing - Instruction 18)
 */
router.put('/config/pricing', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { channel, priceAt100k } = req.body;
        const adminUserId = req.user.id;
        
        // Validation
        if (!channel || !priceAt100k) {
            return res.status(400).json({
                success: false,
                error: 'Channel and price at 100K are required'
            });
        }
        
        if (!['sms', 'email', 'whatsapp'].includes(channel)) {
            return res.status(400).json({
                success: false,
                error: 'Channel must be sms, email, or whatsapp'
            });
        }
        
        if (priceAt100k <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Price at 100K must be positive'
            });
        }
        
        const result = await creditService.updateCreditPricing(
            channel, 
            priceAt100k, 
            adminUserId
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: `${channel} credit pricing updated successfully`
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error updating credit pricing:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * POST /api/credits/calculate-pricing
 * Calculate custom pricing using formula (Instruction 18)
 */
router.post('/calculate-pricing', authenticateToken, async (req, res) => {
    try {
        const { quantity, channel, priceAt100k } = req.body;
        
        // Validation
        if (!quantity || !channel || !priceAt100k) {
            return res.status(400).json({
                success: false,
                error: 'Quantity, channel, and price at 100K are required'
            });
        }
        
        if (!['sms', 'email', 'whatsapp'].includes(channel)) {
            return res.status(400).json({
                success: false,
                error: 'Channel must be sms, email, or whatsapp'
            });
        }
        
        if (quantity <= 0 || priceAt100k <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Quantity and price at 100K must be positive'
            });
        }
        
        const result = await creditService.calculateCustomPricing(
            quantity, 
            channel, 
            priceAt100k
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Custom pricing calculated successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error calculating custom pricing:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// =====================================================
// MY CREDITS (User Routes - Instruction 19)
// =====================================================

/**
 * GET /api/credits/my-balance
 * Get user's current credit balance
 */
router.get('/my-balance', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const result = await creditService.getUserCredits(userId);
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Credit balance retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting user credits:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * GET /api/credits/my-history
 * Get user's credit transaction history
 */
router.get('/my-history', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { limit = 50, offset = 0 } = req.query;
        
        const result = await creditService.getUserCreditHistory(
            userId, 
            parseInt(limit), 
            parseInt(offset)
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Credit history retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting credit history:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// =====================================================
// CREDIT PURCHASE (Payment Integration)
// =====================================================

/**
 * POST /api/credits/purchase
 * Process credit purchase (Stripe integration)
 */
router.post('/purchase', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { channel, quantity, unitPrice, totalAmount, paymentMethod, stripePaymentIntentId } = req.body;
        
        // Validation
        if (!channel || !quantity || !unitPrice || !totalAmount) {
            return res.status(400).json({
                success: false,
                error: 'Channel, quantity, unit price, and total amount are required'
            });
        }
        
        if (!['sms', 'email', 'whatsapp'].includes(channel)) {
            return res.status(400).json({
                success: false,
                error: 'Channel must be sms, email, or whatsapp'
            });
        }
        
        if (quantity <= 0 || unitPrice <= 0 || totalAmount <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Quantity, unit price, and total amount must be positive'
            });
        }
        
        const result = await creditService.processCreditPurchase(
            userId,
            channel,
            quantity,
            unitPrice,
            totalAmount,
            paymentMethod || 'stripe',
            stripePaymentIntentId
        );
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Credit purchase processed successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error processing credit purchase:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * POST /api/credits/complete-purchase
 * Complete credit purchase (after successful payment)
 */
router.post('/complete-purchase', authenticateToken, async (req, res) => {
    try {
        const { purchaseId, transactionId } = req.body;
        
        // Validation
        if (!purchaseId) {
            return res.status(400).json({
                success: false,
                error: 'Purchase ID is required'
            });
        }
        
        const result = await creditService.completeCreditPurchase(
            purchaseId,
            transactionId
        );
        
        if (result.success) {
            res.json({
                success: true,
                message: result.message
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error || result.message
            });
        }
    } catch (error) {
        console.error('Error completing credit purchase:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// =====================================================
// ADMIN STATISTICS
// =====================================================

/**
 * GET /api/credits/stats
 * Get credit usage statistics (admin only)
 */
router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const result = await creditService.getCreditUsageStats(parseInt(days));
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Credit usage statistics retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error getting credit stats:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * GET /api/credits/settings
 * Get credit system settings including SMS character limits
 */
router.get('/settings', authenticateToken, async (req, res) => {
    try {
        const result = await creditService.getCreditConfiguration();
        
        if (result.success) {
            res.json({
                success: true,
                data: result.data,
                message: 'Credit settings retrieved successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error
            });
        }
    } catch (error) {
        console.error('Error fetching credit settings:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch credit settings'
        });
    }
});

module.exports = router;
