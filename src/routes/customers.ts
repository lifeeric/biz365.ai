import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { pool } from '../db/database';
import multer from 'multer';
import csv from 'csv-parser';
import { Readable } from 'stream';

const router = Router();

// Configure multer for CSV uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  }
});

/**
 * Get all customers for the authenticated user's organization
 * GET /api/customers
 */
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const userId = (req.user as any)?.userId;
    const { 
      page = 1, 
      limit = 50, 
      search, 
      status, 
      tier, 
      source,
      sortBy = 'created_at',
      sortOrder = 'desc'
    } = req.query;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const offset = (Number(page) - 1) * Number(limit);
    let whereClause = 'WHERE organization_id = $1 AND deleted_at IS NULL';
    const queryParams: any[] = [organizationId];
    let paramIndex = 2;

    // Add search filter
    if (search) {
      whereClause += ` AND (
        first_name ILIKE $${paramIndex} OR 
        last_name ILIKE $${paramIndex} OR 
        email ILIKE $${paramIndex} OR 
        phone ILIKE $${paramIndex} OR
        company_name ILIKE $${paramIndex}
      )`;
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    // Add status filter
    if (status) {
      whereClause += ` AND customer_status = $${paramIndex}`;
      queryParams.push(status);
      paramIndex++;
    }

    // Add tier filter
    if (tier) {
      whereClause += ` AND customer_tier = $${paramIndex}`;
      queryParams.push(tier);
      paramIndex++;
    }

    // Add source filter
    if (source) {
      whereClause += ` AND customer_source = $${paramIndex}`;
      queryParams.push(source);
      paramIndex++;
    }

    // Validate sortBy
    const allowedSortFields = ['created_at', 'updated_at', 'first_name', 'last_name', 'email', 'customer_status', 'customer_tier'];
    const validSortBy = allowedSortFields.includes(sortBy as string) ? sortBy : 'created_at';
    const validSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM app.customers 
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].total);

    // Get customers with pagination
    const customersQuery = `
      SELECT 
        id, first_name, last_name, email, phone, whatsapp_number,
        date_of_birth, anniversary_date, special_dates,
        address_line1, address_line2, city, state, postal_code, country,
        company_name, job_title, industry,
        preferred_contact_method, preferred_language, timezone,
        newsletter_subscribed, sms_subscribed, whatsapp_subscribed, email_marketing_consent,
        customer_status, customer_tier, customer_source,
        credit_limit, payment_terms, preferred_payment_method,
        notes, tags,
        created_at, updated_at,
        get_customer_full_name(app.customers.*) as full_name,
        get_customer_age(app.customers.*) as age,
        get_upcoming_special_dates(app.customers.*, 30) as upcoming_special_dates
      FROM app.customers 
      ${whereClause}
      ORDER BY ${validSortBy} ${validSortOrder}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    
    queryParams.push(Number(limit), offset);
    const customersResult = await pool.query(customersQuery, queryParams);

    res.json({
      success: true,
      data: customersResult.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ 
      error: 'Failed to fetch customers',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get a specific customer by ID
 * GET /api/customers/:id
 */
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const customerId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const customerQuery = `
      SELECT 
        id, first_name, last_name, email, phone, whatsapp_number,
        date_of_birth, anniversary_date, special_dates,
        address_line1, address_line2, city, state, postal_code, country,
        company_name, job_title, industry,
        preferred_contact_method, preferred_language, timezone,
        newsletter_subscribed, sms_subscribed, whatsapp_subscribed, email_marketing_consent,
        customer_status, customer_tier, customer_source,
        credit_limit, payment_terms, preferred_payment_method,
        notes, tags,
        created_at, updated_at,
        get_customer_full_name(app.customers.*) as full_name,
        get_customer_age(app.customers.*) as age,
        get_upcoming_special_dates(app.customers.*, 30) as upcoming_special_dates
      FROM app.customers 
      WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
    `;

    const result = await pool.query(customerQuery, [customerId, organizationId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching customer:', error);
    res.status(500).json({ 
      error: 'Failed to fetch customer',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Create a new customer
 * POST /api/customers
 */
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const userId = (req.user as any)?.userId;
    const customerData = req.body;

    if (!organizationId || !userId) {
      return res.status(400).json({ error: 'Organization ID or User ID not found' });
    }

    // Validate required fields
    if (!customerData.first_name || !customerData.last_name) {
      return res.status(400).json({ error: 'First name and last name are required' });
    }

    // Check for duplicate email
    if (customerData.email) {
      const emailCheck = await pool.query(`
        SELECT id FROM app.customers 
        WHERE email = $1 AND organization_id = $2 AND deleted_at IS NULL
      `, [customerData.email, organizationId]);

      if (emailCheck.rows.length > 0) {
        return res.status(409).json({ error: 'Customer with this email already exists' });
      }
    }

    const insertQuery = `
      INSERT INTO app.customers (
        organization_id, user_id, first_name, last_name, email, phone, whatsapp_number,
        date_of_birth, anniversary_date, special_dates,
        address_line1, address_line2, city, state, postal_code, country,
        company_name, job_title, industry,
        preferred_contact_method, preferred_language, timezone,
        newsletter_subscribed, sms_subscribed, whatsapp_subscribed, email_marketing_consent,
        customer_status, customer_tier, customer_source,
        credit_limit, payment_terms, preferred_payment_method,
        notes, tags, created_by, updated_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
        $31, $32, $33, $34, $35, $36, $37
      ) RETURNING *
    `;

    const values = [
      organizationId, userId,
      customerData.first_name, customerData.last_name,
      customerData.email || null, customerData.phone || null, customerData.whatsapp_number || null,
      customerData.date_of_birth || null, customerData.anniversary_date || null,
      JSON.stringify(customerData.special_dates || []),
      customerData.address_line1 || null, customerData.address_line2 || null,
      customerData.city || null, customerData.state || null, customerData.postal_code || null,
      customerData.country || 'US',
      customerData.company_name || null, customerData.job_title || null, customerData.industry || null,
      customerData.preferred_contact_method || 'email', customerData.preferred_language || 'en',
      customerData.timezone || 'UTC',
      customerData.newsletter_subscribed || false, customerData.sms_subscribed || false,
      customerData.whatsapp_subscribed || false, customerData.email_marketing_consent || false,
      customerData.customer_status || 'active', customerData.customer_tier || 'standard',
      customerData.customer_source || 'manual',
      customerData.credit_limit || null, customerData.payment_terms || null,
      customerData.preferred_payment_method || null,
      customerData.notes || null, JSON.stringify(customerData.tags || []),
      userId, userId
    ];

    const result = await pool.query(insertQuery, values);

    res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Customer created successfully'
    });
  } catch (error) {
    console.error('Error creating customer:', error);
    res.status(500).json({ 
      error: 'Failed to create customer',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Update a customer
 * PUT /api/customers/:id
 */
router.put('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const userId = (req.user as any)?.userId;
    const customerId = req.params.id;
    const customerData = req.body;

    if (!organizationId || !userId) {
      return res.status(400).json({ error: 'Organization ID or User ID not found' });
    }

    // Check if customer exists and belongs to organization
    const existingCustomer = await pool.query(`
      SELECT id FROM app.customers 
      WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
    `, [customerId, organizationId]);

    if (existingCustomer.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Check for duplicate email (excluding current customer)
    if (customerData.email) {
      const emailCheck = await pool.query(`
        SELECT id FROM app.customers 
        WHERE email = $1 AND organization_id = $2 AND id != $3 AND deleted_at IS NULL
      `, [customerData.email, organizationId, customerId]);

      if (emailCheck.rows.length > 0) {
        return res.status(409).json({ error: 'Customer with this email already exists' });
      }
    }

    const updateQuery = `
      UPDATE app.customers SET
        first_name = $1, last_name = $2, email = $3, phone = $4, whatsapp_number = $5,
        date_of_birth = $6, anniversary_date = $7, special_dates = $8,
        address_line1 = $9, address_line2 = $10, city = $11, state = $12, postal_code = $13, country = $14,
        company_name = $15, job_title = $16, industry = $17,
        preferred_contact_method = $18, preferred_language = $19, timezone = $20,
        newsletter_subscribed = $21, sms_subscribed = $22, whatsapp_subscribed = $23, email_marketing_consent = $24,
        customer_status = $25, customer_tier = $26, customer_source = $27,
        credit_limit = $28, payment_terms = $29, preferred_payment_method = $30,
        notes = $31, tags = $32, updated_by = $33, updated_at = NOW()
      WHERE id = $34 AND organization_id = $35 AND deleted_at IS NULL
      RETURNING *
    `;

    const values = [
      customerData.first_name, customerData.last_name,
      customerData.email || null, customerData.phone || null, customerData.whatsapp_number || null,
      customerData.date_of_birth || null, customerData.anniversary_date || null,
      JSON.stringify(customerData.special_dates || []),
      customerData.address_line1 || null, customerData.address_line2 || null,
      customerData.city || null, customerData.state || null, customerData.postal_code || null,
      customerData.country || 'US',
      customerData.company_name || null, customerData.job_title || null, customerData.industry || null,
      customerData.preferred_contact_method || 'email', customerData.preferred_language || 'en',
      customerData.timezone || 'UTC',
      customerData.newsletter_subscribed || false, customerData.sms_subscribed || false,
      customerData.whatsapp_subscribed || false, customerData.email_marketing_consent || false,
      customerData.customer_status || 'active', customerData.customer_tier || 'standard',
      customerData.customer_source || 'manual',
      customerData.credit_limit || null, customerData.payment_terms || null,
      customerData.preferred_payment_method || null,
      customerData.notes || null, JSON.stringify(customerData.tags || []),
      userId, customerId, organizationId
    ];

    const result = await pool.query(updateQuery, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Customer updated successfully'
    });
  } catch (error) {
    console.error('Error updating customer:', error);
    res.status(500).json({ 
      error: 'Failed to update customer',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Delete a customer (soft delete)
 * DELETE /api/customers/:id
 */
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const userId = (req.user as any)?.userId;
    const customerId = req.params.id;

    if (!organizationId || !userId) {
      return res.status(400).json({ error: 'Organization ID or User ID not found' });
    }

    const deleteQuery = `
      UPDATE app.customers SET
        deleted_at = NOW(), updated_by = $1, updated_at = NOW()
      WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL
      RETURNING id, first_name, last_name, email
    `;

    const result = await pool.query(deleteQuery, [userId, customerId, organizationId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({
      success: true,
      message: 'Customer deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting customer:', error);
    res.status(500).json({ 
      error: 'Failed to delete customer',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Import customers from CSV
 * POST /api/customers/import
 */
router.post('/import', authenticateToken, upload.single('csvFile'), async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const userId = (req.user as any)?.userId;

    if (!organizationId || !userId) {
      return res.status(400).json({ error: 'Organization ID or User ID not found' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const csvData: any[] = [];
    const errors: string[] = [];
    let successCount = 0;
    let errorCount = 0;

    // Parse CSV
    const stream = Readable.from(req.file.buffer);
    
    await new Promise((resolve, reject) => {
      stream
        .pipe(csv())
        .on('data', (row) => {
          csvData.push(row);
        })
        .on('end', resolve)
        .on('error', reject);
    });

    // Process each row
    for (let i = 0; i < csvData.length; i++) {
      const row = csvData[i];
      const rowNumber = i + 2; // +2 because CSV starts from row 2 (row 1 is header)

      try {
        // Validate required fields
        if (!row.first_name || !row.last_name) {
          errors.push(`Row ${rowNumber}: First name and last name are required`);
          errorCount++;
          continue;
        }

        // Check for duplicate email
        if (row.email) {
          const emailCheck = await pool.query(`
            SELECT id FROM app.customers 
            WHERE email = $1 AND organization_id = $2 AND deleted_at IS NULL
          `, [row.email, organizationId]);

          if (emailCheck.rows.length > 0) {
            errors.push(`Row ${rowNumber}: Customer with email ${row.email} already exists`);
            errorCount++;
            continue;
          }
        }

        // Insert customer
        const insertQuery = `
          INSERT INTO app.customers (
            organization_id, user_id, first_name, last_name, email, phone, whatsapp_number,
            date_of_birth, anniversary_date, special_dates,
            address_line1, address_line2, city, state, postal_code, country,
            company_name, job_title, industry,
            preferred_contact_method, preferred_language, timezone,
            newsletter_subscribed, sms_subscribed, whatsapp_subscribed, email_marketing_consent,
            customer_status, customer_tier, customer_source,
            credit_limit, payment_terms, preferred_payment_method,
            notes, tags, created_by, updated_by
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37
          )
        `;

        const values = [
          organizationId, userId,
          row.first_name, row.last_name,
          row.email || null, row.phone || null, row.whatsapp_number || null,
          row.date_of_birth || null, row.anniversary_date || null,
          JSON.stringify(row.special_dates ? JSON.parse(row.special_dates) : []),
          row.address_line1 || null, row.address_line2 || null,
          row.city || null, row.state || null, row.postal_code || null,
          row.country || 'US',
          row.company_name || null, row.job_title || null, row.industry || null,
          row.preferred_contact_method || 'email', row.preferred_language || 'en',
          row.timezone || 'UTC',
          row.newsletter_subscribed === 'true' || false, row.sms_subscribed === 'true' || false,
          row.whatsapp_subscribed === 'true' || false, row.email_marketing_consent === 'true' || false,
          row.customer_status || 'active', row.customer_tier || 'standard',
          'csv_import',
          row.credit_limit || null, row.payment_terms || null,
          row.preferred_payment_method || null,
          row.notes || null, JSON.stringify(row.tags ? JSON.parse(row.tags) : []),
          userId, userId
        ];

        await pool.query(insertQuery, values);
        successCount++;

      } catch (error) {
        errors.push(`Row ${rowNumber}: ${error instanceof Error ? error.message : String(error)}`);
        errorCount++;
      }
    }

    res.json({
      success: true,
      message: 'CSV import completed',
      data: {
        totalRows: csvData.length,
        successCount,
        errorCount,
        errors: errors.slice(0, 10) // Limit errors to first 10
      }
    });

  } catch (error) {
    console.error('Error importing customers:', error);
    res.status(500).json({ 
      error: 'Failed to import customers',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get customer statistics
 * GET /api/customers/stats
 */
router.get('/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const statsQuery = `
      SELECT 
        COUNT(*) as total_customers,
        COUNT(CASE WHEN customer_status = 'active' THEN 1 END) as active_customers,
        COUNT(CASE WHEN customer_status = 'inactive' THEN 1 END) as inactive_customers,
        COUNT(CASE WHEN customer_status = 'vip' THEN 1 END) as vip_customers,
        COUNT(CASE WHEN customer_status = 'prospect' THEN 1 END) as prospect_customers,
        COUNT(CASE WHEN customer_tier = 'standard' THEN 1 END) as standard_tier,
        COUNT(CASE WHEN customer_tier = 'premium' THEN 1 END) as premium_tier,
        COUNT(CASE WHEN customer_tier = 'vip' THEN 1 END) as vip_tier,
        COUNT(CASE WHEN customer_source = 'manual' THEN 1 END) as manual_source,
        COUNT(CASE WHEN customer_source = 'csv_import' THEN 1 END) as csv_source,
        COUNT(CASE WHEN customer_source = 'pos_system' THEN 1 END) as pos_source,
        COUNT(CASE WHEN newsletter_subscribed = true THEN 1 END) as newsletter_subscribers,
        COUNT(CASE WHEN sms_subscribed = true THEN 1 END) as sms_subscribers,
        COUNT(CASE WHEN whatsapp_subscribed = true THEN 1 END) as whatsapp_subscribers,
        COUNT(CASE WHEN date_of_birth IS NOT NULL THEN 1 END) as customers_with_birthday,
        COUNT(CASE WHEN anniversary_date IS NOT NULL THEN 1 END) as customers_with_anniversary
      FROM app.customers 
      WHERE organization_id = $1 AND deleted_at IS NULL
    `;

    const result = await pool.query(statsQuery, [organizationId]);

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching customer stats:', error);
    res.status(500).json({ 
      error: 'Failed to fetch customer statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;