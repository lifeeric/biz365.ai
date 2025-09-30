/**
 * Customer Routes
 * Comprehensive customer management API endpoints from Instruction 30
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';
import customerService from '../services/customerService';
import customerValidationService from '../services/customerValidationService';
import { validationResult, query, param, body } from 'express-validator';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/customers
 * Get customers with filters, search, and pagination
 */
router.get('/', [
  query('search').optional().isString().withMessage('Search must be a string'),
  query('segment').optional().isString().withMessage('Segment must be a string'),
  query('source').optional().isString().withMessage('Source must be a string'),
  query('dateFrom').optional().isISO8601().withMessage('Date from must be valid ISO date'),
  query('dateTo').optional().isISO8601().withMessage('Date to must be valid ISO date'),
  query('isBlocked').optional().isBoolean().withMessage('Is blocked must be boolean'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be positive integer'),
  query('size').optional().isInt({ min: 1, max: 100 }).withMessage('Size must be between 1 and 100'),
  query('sortField').optional().isString().withMessage('Sort field must be string'),
  query('sortDirection').optional().isIn(['ASC', 'DESC']).withMessage('Sort direction must be ASC or DESC')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const {
      search,
      segment,
      source,
      dateFrom,
      dateTo,
      isBlocked,
      page = 1,
      size = 50,
      sortField = 'createdAt',
      sortDirection = 'DESC'
    } = req.query;

    const filters = {
      search: search as string,
      segment: segment as string,
      source: source as string,
      dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo: dateTo ? new Date(dateTo as string) : undefined,
      isBlocked: isBlocked ? isBlocked === 'true' : undefined
    };

    const sort = {
      field: sortField as string,
      direction: sortDirection as 'ASC' | 'DESC'
    };

    const result = await customerService.getCustomers({
      organizationId,
      filters,
      page: parseInt(page as string),
      size: parseInt(size as string),
      sort
    });

    res.json({
      success: true,
      data: result,
      message: 'Customers retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customers:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customers'
    });
  }
});

/**
 * GET /api/customers/:id
 * Get customer by ID with lifecycle and metrics
 */
router.get('/:id', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const result = await customerService.getCustomerById(customerId, organizationId);

    res.json({
      success: true,
      data: result,
      message: 'Customer retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customer:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer'
    });
  }
});

/**
 * POST /api/customers
 * Create a new customer
 */
router.post('/', [
  body('firstName').notEmpty().withMessage('First name is required'),
  body('lastName').notEmpty().withMessage('Last name is required'),
  body('email').optional().isEmail().withMessage('Email must be valid'),
  body('mobileNumber').optional().isString().withMessage('Mobile number must be string'),
  body('whatsappNumber').optional().isString().withMessage('WhatsApp number must be string'),
  body('preferredContactMethod').optional().isIn(['WhatsApp', 'Email']).withMessage('Preferred contact method must be WhatsApp or Email'),
  body('dateOfBirth').optional().isISO8601().withMessage('Date of birth must be valid ISO date'),
  body('anniversaryDate').optional().isISO8601().withMessage('Anniversary date must be valid ISO date'),
  body('source').optional().isIn(['Manual', 'CSV Import', 'POS', 'Referral', 'Website']).withMessage('Invalid source')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const customer = await customerService.createCustomer(req.body, organizationId, userId);

    res.status(201).json({
      success: true,
      data: customer,
      message: 'Customer created successfully'
    });
  } catch (error) {
    console.error('Error creating customer:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to create customer'
    });
  }
});

/**
 * PUT /api/customers/:id
 * Update customer
 */
router.put('/:id', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID'),
  body('firstName').optional().notEmpty().withMessage('First name cannot be empty'),
  body('lastName').optional().notEmpty().withMessage('Last name cannot be empty'),
  body('email').optional().isEmail().withMessage('Email must be valid'),
  body('mobileNumber').optional().isString().withMessage('Mobile number must be string'),
  body('whatsappNumber').optional().isString().withMessage('WhatsApp number must be string'),
  body('preferredContactMethod').optional().isIn(['WhatsApp', 'Email']).withMessage('Preferred contact method must be WhatsApp or Email'),
  body('dateOfBirth').optional().isISO8601().withMessage('Date of birth must be valid ISO date'),
  body('anniversaryDate').optional().isISO8601().withMessage('Anniversary date must be valid ISO date'),
  body('source').optional().isIn(['Manual', 'CSV Import', 'POS', 'Referral', 'Website']).withMessage('Invalid source')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const customer = await customerService.updateCustomer(customerId, organizationId, req.body, userId);

    res.json({
      success: true,
      data: customer,
      message: 'Customer updated successfully'
    });
  } catch (error) {
    console.error('Error updating customer:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to update customer'
    });
  }
});

/**
 * PUT /api/customers/:id/block
 * Block/Unblock customer
 */
router.put('/:id/block', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID'),
  body('isBlocked').isBoolean().withMessage('Is blocked must be boolean'),
  body('reason').optional().isString().withMessage('Reason must be string')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;
    const { isBlocked, reason } = req.body;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const customer = await customerService.toggleBlockCustomer(customerId, organizationId, isBlocked, reason, userId);

    res.json({
      success: true,
      data: customer,
      message: `Customer ${isBlocked ? 'blocked' : 'unblocked'} successfully`
    });
  } catch (error) {
    console.error('Error toggling customer block status:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to update customer block status'
    });
  }
});

/**
 * DELETE /api/customers/:id
 * Delete customer
 */
router.delete('/:id', [
  param('id').isUUID().withMessage('Customer ID must be a valid UUID')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const customerId = req.params.id;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    await customerService.deleteCustomer(customerId, organizationId, userId);

    res.json({
      success: true,
      message: 'Customer deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting customer:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to delete customer'
    });
  }
});

/**
 * POST /api/customers/import
 * Import customers from CSV
 */
router.post('/import', [
  body('csvData').isArray().withMessage('CSV data must be an array'),
  body('csvData.*.firstName').notEmpty().withMessage('First name is required for all rows'),
  body('csvData.*.lastName').notEmpty().withMessage('Last name is required for all rows')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;
    const { csvData } = req.body;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const result = await customerService.importCustomers(csvData, organizationId, userId);

    res.json({
      success: true,
      data: result,
      message: 'Customer import completed'
    });
  } catch (error) {
    console.error('Error importing customers:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to import customers'
    });
  }
});

/**
 * POST /api/customers/bulk-action
 * Perform bulk actions on customers
 */
router.post('/bulk-action', [
  body('customerIds').isArray().withMessage('Customer IDs must be an array'),
  body('customerIds.*').isUUID().withMessage('Each customer ID must be a valid UUID'),
  body('action').isIn(['block', 'unblock', 'export', 'assign_source', 'segment_refresh']).withMessage('Invalid action'),
  body('data').optional().isObject().withMessage('Data must be an object')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const userId = (req as AuthenticatedRequest).user?.userId;
    const { customerIds, action, data } = req.body;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const result = await customerService.bulkAction(customerIds, organizationId, action, data, userId);

    res.json({
      success: true,
      data: result,
      message: 'Bulk action completed'
    });
  } catch (error) {
    console.error('Error performing bulk action:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to perform bulk action'
    });
  }
});

/**
 * GET /api/customers/statistics
 * Get customer statistics
 */
router.get('/statistics', [
  query('dateFrom').optional().isISO8601().withMessage('Date from must be valid ISO date'),
  query('dateTo').optional().isISO8601().withMessage('Date to must be valid ISO date')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const { dateFrom, dateTo } = req.query;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const statistics = await customerService.getCustomerStatistics(
      organizationId,
      dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo ? new Date(dateTo as string) : undefined
    );

    res.json({
      success: true,
      data: statistics,
      message: 'Customer statistics retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting customer statistics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get customer statistics'
    });
  }
});

/**
 * GET /api/customers/export/sample
 * Get sample CSV template
 */
router.get('/export/sample', async (req: Request, res: Response) => {
  try {
    const sampleCSV = customerService.generateSampleCSV();

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="customer_import_template.csv"');
    res.send(sampleCSV);
  } catch (error) {
    console.error('Error generating sample CSV:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate sample CSV'
    });
  }
});

/**
 * POST /api/customers/export
 * Export customer data
 */
router.post('/export', [
  body('customerIds').isArray().withMessage('Customer IDs must be an array'),
  body('customerIds.*').isUUID().withMessage('Each customer ID must be a valid UUID'),
  body('format').isIn(['csv', 'pdf']).withMessage('Format must be csv or pdf')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    const { customerIds, format } = req.body;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: 'Organization ID is required'
      });
    }

    const exportData = await customerService.exportCustomerData(customerIds, organizationId, format);

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="customers_export.csv"');
      res.send(exportData);
    } else {
      res.json({
        success: true,
        data: { downloadUrl: exportData },
        message: 'Export completed'
      });
    }
  } catch (error) {
    console.error('Error exporting customer data:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to export customer data'
    });
  }
});

export default router;