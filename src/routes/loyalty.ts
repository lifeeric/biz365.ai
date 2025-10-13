/**
 * Loyalty API Routes
 * Handles loyalty tracking, mobile number search, and real-time updates
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import LoyaltyService from '../services/loyaltyService';
import { pool } from '../db/database';
import { body, query, param, validationResult } from 'express-validator';

const router = Router();

/**
 * GET /api/loyalty/search/:mobileNumber
 * Search customers by mobile number for loyalty tracking
 */
router.get('/search/:mobileNumber', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    const { mobileNumber } = req.params;
    
    const customers = await LoyaltyService.searchCustomersByMobile(organizationId, mobileNumber);
    
    res.json({
      success: true,
      customers,
      total: customers.length
    });
  } catch (error) {
    console.error('Error searching customers by mobile:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to search customers by mobile number' 
    });
  }
});

/**
 * GET /api/loyalty/balance/:customerId
 * Get customer loyalty balance
 */
router.get('/balance/:customerId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    const { customerId } = req.params;
    const { mobileNumber } = req.query;
    
    if (!mobileNumber) {
      return res.status(400).json({ 
        success: false, 
        error: 'Mobile number is required' 
      });
    }
    
    const loyaltyBalance = await LoyaltyService.getCustomerLoyaltyBalance(
      organizationId, 
      customerId, 
      mobileNumber as string
    );
    
    res.json({
      success: true,
      loyaltyBalance
    });
  } catch (error) {
    console.error('Error getting loyalty balance:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get loyalty balance' 
    });
  }
});

/**
 * GET /api/loyalty/history/:mobileNumber
 * Get customer loyalty transaction history
 */
router.get('/history/:mobileNumber', authenticateToken, [
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }
    
    const { organizationId } = (req as any).user;
    const { mobileNumber } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    
    const transactions = await LoyaltyService.getCustomerLoyaltyHistory(
      organizationId, 
      mobileNumber, 
      limit, 
      offset
    );
    
    res.json({
      success: true,
      transactions,
      pagination: {
        limit,
        offset,
        total: transactions.length
      }
    });
  } catch (error) {
    console.error('Error getting loyalty history:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get loyalty history' 
    });
  }
});

/**
 * POST /api/loyalty/award-points
 * Award loyalty points for a purchase or activity
 */
router.post('/award-points', authenticateToken, [
  body('customerId').isUUID().withMessage('Customer ID must be a valid UUID'),
  body('mobileNumber').isString().notEmpty().withMessage('Mobile number is required'),
  body('purchaseAmountUsd').isFloat({ min: 0 }).withMessage('Purchase amount must be a positive number'),
  body('transactionSource').optional().isString().withMessage('Transaction source must be a string'),
  body('referenceId').optional().isString().withMessage('Reference ID must be a string'),
  body('referenceType').optional().isString().withMessage('Reference type must be a string'),
  body('description').optional().isString().withMessage('Description must be a string')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }
    
    const { organizationId } = (req as any).user;
    const {
      customerId,
      mobileNumber,
      purchaseAmountUsd,
      transactionSource = 'manual',
      referenceId,
      referenceType,
      description
    } = req.body;
    
    const transaction = await LoyaltyService.awardLoyaltyPoints(
      organizationId,
      customerId,
      mobileNumber,
      purchaseAmountUsd,
      transactionSource,
      referenceId,
      referenceType,
      description
    );
    
    res.json({
      success: true,
      transaction,
      message: `Awarded ${transaction.pointsAmount} loyalty points`
    });
  } catch (error) {
    console.error('Error awarding loyalty points:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to award loyalty points' 
    });
  }
});

/**
 * POST /api/loyalty/calculate-points
 * Calculate loyalty points for a purchase without awarding them
 */
router.post('/calculate-points', authenticateToken, [
  body('customerId').isUUID().withMessage('Customer ID must be a valid UUID'),
  body('mobileNumber').isString().notEmpty().withMessage('Mobile number is required'),
  body('purchaseAmountUsd').isFloat({ min: 0 }).withMessage('Purchase amount must be a positive number'),
  body('transactionSource').optional().isString().withMessage('Transaction source must be a string'),
  body('referenceId').optional().isString().withMessage('Reference ID must be a string'),
  body('referenceType').optional().isString().withMessage('Reference type must be a string')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }
    
    const { organizationId } = (req as any).user;
    const {
      customerId,
      mobileNumber,
      purchaseAmountUsd,
      transactionSource = 'manual',
      referenceId,
      referenceType
    } = req.body;
    
    const calculation = await LoyaltyService.calculateLoyaltyPoints(
      organizationId,
      customerId,
      mobileNumber,
      purchaseAmountUsd,
      transactionSource,
      referenceId,
      referenceType
    );
    
    res.json({
      success: true,
      calculation
    });
  } catch (error) {
    console.error('Error calculating loyalty points:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to calculate loyalty points' 
    });
  }
});

/**
 * GET /api/loyalty/program
 * Get loyalty program configuration
 */
router.get('/program', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    
    const loyaltyProgram = await LoyaltyService.getLoyaltyProgram(organizationId);
    
    res.json({
      success: true,
      loyaltyProgram
    });
  } catch (error) {
    console.error('Error getting loyalty program:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get loyalty program' 
    });
  }
});

/**
 * GET /api/loyalty/statistics
 * Get loyalty statistics for the organization
 */
router.get('/statistics', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    
    const statistics = await LoyaltyService.getLoyaltyStatistics(organizationId);
    
    res.json({
      success: true,
      statistics
    });
  } catch (error) {
    console.error('Error getting loyalty statistics:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get loyalty statistics' 
    });
  }
});

/**
 * GET /api/loyalty/customers
 * Get all customers with loyalty balances
 */
router.get('/customers', authenticateToken, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('sortBy').optional().isIn(['current_points', 'lifetime_points_earned', 'lifetime_spend_usd', 'last_purchase_at', 'created_at']).withMessage('Invalid sort field'),
  query('sortOrder').optional().isIn(['ASC', 'DESC']).withMessage('Sort order must be ASC or DESC'),
  query('minPoints').optional().isInt({ min: 0 }).withMessage('Minimum points must be non-negative'),
  query('tierId').optional().isUUID().withMessage('Tier ID must be a valid UUID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }
    
    const { organizationId } = (req as any).user;
    const {
      page = '1',
      limit = '50',
      sortBy = 'current_points',
      sortOrder = 'DESC',
      minPoints,
      tierId
    } = req.query;
    
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    
    // Build WHERE clause
    const conditions: string[] = ['clb.organization_id = $1'];
    const params: any[] = [organizationId];
    let paramIndex = 2;
    
    if (minPoints) {
      conditions.push(`clb.current_points >= $${paramIndex}`);
      params.push(minPoints);
      paramIndex++;
    }
    
    if (tierId) {
      conditions.push(`clb.current_tier_id = $${paramIndex}`);
      params.push(tierId);
      paramIndex++;
    }
    
    const whereClause = conditions.join(' AND ');
    
    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM app.customer_loyalty_balances clb
      WHERE ${whereClause}
    `;
    
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].total);
    
    // Get customers with loyalty balances
    const query = `
      SELECT 
        clb.*,
        c.firstname,
        c.lastname,
        c.email,
        c.mobile_number,
        lt.tier_name,
        lt.tier_color,
        lt.bonus_multiplier
      FROM app.customer_loyalty_balances clb
      JOIN app.customers c ON clb.customer_id = c.id
      LEFT JOIN app.loyalty_tiers lt ON clb.current_tier_id = lt.id
      WHERE ${whereClause}
      ORDER BY clb.${sortBy} ${sortOrder}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    
    params.push(parseInt(limit as string), offset);
    
    const result = await pool.query(query, params);
    
    res.json({
      success: true,
      customers: result.rows,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string))
      }
    });
    
  } catch (error) {
    console.error('Error getting customers with loyalty balances:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get customers with loyalty balances' 
    });
  }
});

/**
 * POST /api/loyalty/sync-pos-transaction
 * Sync POS transaction and award loyalty points
 */
router.post('/sync-pos-transaction', authenticateToken, [
  body('customerId').isUUID().withMessage('Customer ID must be a valid UUID'),
  body('mobileNumber').isString().notEmpty().withMessage('Mobile number is required'),
  body('transactionId').isString().notEmpty().withMessage('Transaction ID is required'),
  body('purchaseAmountUsd').isFloat({ min: 0 }).withMessage('Purchase amount must be a positive number'),
  body('transactionDate').isISO8601().withMessage('Transaction date must be a valid ISO date'),
  body('items').optional().isArray().withMessage('Items must be an array'),
  body('storeLocation').optional().isString().withMessage('Store location must be a string'),
  body('cashierName').optional().isString().withMessage('Cashier name must be a string')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }
    
    const { organizationId } = (req as any).user;
    const {
      customerId,
      mobileNumber,
      transactionId,
      purchaseAmountUsd,
      transactionDate,
      items = [],
      storeLocation,
      cashierName
    } = req.body;
    
    // Award loyalty points
    const transaction = await LoyaltyService.awardLoyaltyPoints(
      organizationId,
      customerId,
      mobileNumber,
      purchaseAmountUsd,
      'pos_purchase',
      transactionId,
      'pos_transaction',
      `POS purchase at ${storeLocation || 'store'}`
    );
    
    res.json({
      success: true,
      transaction,
      message: `Synced POS transaction and awarded ${transaction.pointsAmount} loyalty points`
    });
  } catch (error) {
    console.error('Error syncing POS transaction:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to sync POS transaction' 
    });
  }
});

export default router;