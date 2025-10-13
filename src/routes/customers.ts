import { Router, Request, Response } from 'express';
import { Pool } from 'pg';
import { authenticateToken } from '../middleware/auth';
import multer from 'multer';
import csvParser from 'csv-parser';
import { Readable } from 'stream';

const router = Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Configure multer for CSV file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

/**
 * Helper function to format US phone number
 */
function formatUSPhone(phone: string): string {
  if (!phone) return '';
  
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');
  
  // If it starts with 1 and has 11 digits, it's already in E.164 format
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }
  
  // If it has 10 digits, add +1 prefix
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  
  // Return as-is if it doesn't match expected format
  return phone;
}

/**
 * Helper function to validate customer data
 */
function validateCustomerData(data: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // At least one contact method required (email or mobile_number)
  if (!data.email && !data.mobile_number) {
    errors.push('At least one contact method (email or mobile_number) is required');
  }
  
  // Validate email format if provided
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push('Invalid email format');
  }
  
  // Validate US phone format if provided
  if (data.mobile_number) {
    const digits = data.mobile_number.replace(/\D/g, '');
    if (digits.length !== 10 && digits.length !== 11) {
      errors.push('Invalid US phone number format (must be 10 or 11 digits)');
    }
  }
  
  // Validate dates if provided
  if (data.date_of_birth && isNaN(Date.parse(data.date_of_birth))) {
    errors.push('Invalid date_of_birth format');
  }
  
  if (data.anniversary_date && isNaN(Date.parse(data.anniversary_date))) {
    errors.push('Invalid anniversary_date format');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * GET /api/customers
 * Get all customers for the organization with filtering and sorting
 */
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId, userId } = (req as any).user;
    const {
      page = '1',
      limit = '50',
      sortBy = 'created_at',
      sortOrder = 'DESC',
      search = '',
      source = '',
      hasEmail = '',
      hasMobile = '',
      segment = ''
    } = req.query;

    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    
    // Build WHERE clause
    const conditions: string[] = ['c.organization_id = $1'];
    const params: any[] = [organizationId];
    let paramIndex = 2;
    
    // Search filter (name, email, or phone)
    if (search) {
      conditions.push(`(
        c.firstname ILIKE $${paramIndex} OR 
        c.lastname ILIKE $${paramIndex} OR 
        c.email ILIKE $${paramIndex} OR 
        c.mobile_number ILIKE $${paramIndex}
      )`);
      params.push(`%${search}%`);
      paramIndex++;
    }
    
    // Source filter
    if (source) {
      conditions.push(`c.source = $${paramIndex}`);
      params.push(source);
      paramIndex++;
    }
    
    // Email filter
    if (hasEmail === 'true') {
      conditions.push('c.email IS NOT NULL');
    } else if (hasEmail === 'false') {
      conditions.push('c.email IS NULL');
    }
    
    // Mobile filter
    if (hasMobile === 'true') {
      conditions.push('c.mobile_number IS NOT NULL');
    } else if (hasMobile === 'false') {
      conditions.push('c.mobile_number IS NULL');
    }
    
    // Segment filter
    if (segment) {
      conditions.push(`c.segment = $${paramIndex}`);
      params.push(segment);
      paramIndex++;
    }
    
    const whereClause = conditions.join(' AND ');
    
    // Validate sort column
    const validSortColumns = ['created_at', 'firstname', 'lastname', 'email', 'mobile_number', 'last_order_at', 'lifetime_value'];
    const sortColumn = validSortColumns.includes(sortBy as string) ? sortBy : 'created_at';
    const order = sortOrder === 'ASC' ? 'ASC' : 'DESC';
    
    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM app.customers c
      WHERE ${whereClause}
    `;
    
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].total);
    
    // Get customers with loyalty data
    const query = `
      SELECT 
        c.id,
        c.firstname,
        c.lastname,
        c.email,
        c.mobile_number,
        c.whatsapp_number,
        c.date_of_birth,
        c.anniversary_date,
        c.address_line1,
        c.address_line2,
        c.city,
        c.state,
        c.zip,
        c.country,
        c.source,
        c.segment,
        c.last_order_at,
        c.order_count,
        c.lifetime_value,
        c.aov,
        c.is_blocked,
        c.created_at,
        c.updated_at,
        -- Loyalty data
        clb.current_points as loyalty_points,
        clb.lifetime_points_earned,
        clb.lifetime_spend_usd,
        clb.total_transactions as loyalty_transactions,
        clb.last_purchase_at as loyalty_last_purchase,
        lt.tier_name as loyalty_tier,
        lt.tier_color as loyalty_tier_color,
        lt.bonus_multiplier as loyalty_multiplier
      FROM app.customers c
      LEFT JOIN app.customer_loyalty_balances clb ON c.id = clb.customer_id AND clb.organization_id = c.organization_id
      LEFT JOIN app.loyalty_tiers lt ON clb.current_tier_id = lt.id
      WHERE ${whereClause}
      ORDER BY c.${sortColumn} ${order}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    
    params.push(parseInt(limit as string), offset);
    
    const result = await pool.query(query, params);

    res.json({
      customers: result.rows,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string))
      }
    });
    
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

/**
 * POST /api/customers
 * Create a single customer manually
 */
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId, userId } = (req as any).user;
    const customerData = req.body;
    
    // Validate customer data
    const validation = validateCustomerData(customerData);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Validation failed', 
        details: validation.errors 
      });
    }
    
    // Format phone number to US format
    if (customerData.mobile_number) {
      customerData.mobile_number = formatUSPhone(customerData.mobile_number);
    }
    
    // Set default values
    const source = 'Manual';
    const country = customerData.country || 'US';
    
    // Insert customer
    const query = `
      INSERT INTO app.customers (
        organization_id,
        user_id,
        firstname,
        lastname,
        email,
        mobile_number,
        whatsapp_number,
        date_of_birth,
        anniversary_date,
        address_line1,
        address_line2,
        city,
        state,
        zip,
        country,
        source,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW()
      )
      RETURNING *
    `;
    
    const values = [
      organizationId,
      userId,
      customerData.firstname || '',
      customerData.lastname || '',
      customerData.email || null,
      customerData.mobile_number || null,
      customerData.whatsapp_number || null,
      customerData.date_of_birth || null,
      customerData.anniversary_date || null,
      customerData.address_line1 || null,
      customerData.address_line2 || null,
      customerData.city || null,
      customerData.state || null,
      customerData.zip || null,
      country,
      source
    ];
    
    const result = await pool.query(query, values);

    res.status(201).json({
      message: 'Customer created successfully',
      customer: result.rows[0]
    });
    
  } catch (error: any) {
    console.error('Error creating customer:', error);
    
    // Handle unique constraint violations
    if (error.code === '23505') {
      if (error.constraint?.includes('email')) {
        return res.status(409).json({ error: 'Customer with this email already exists' });
      }
      if (error.constraint?.includes('mobile')) {
        return res.status(409).json({ error: 'Customer with this mobile number already exists' });
      }
    }
    
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

/**
 * POST /api/customers/upload-csv
 * Bulk upload customers from CSV file
 */
router.post('/upload-csv', authenticateToken, upload.single('file'), async (req: Request, res: Response) => {
  try {
    const { organizationId, userId } = (req as any).user;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const results: any[] = [];
    const errors: any[] = [];
    let successCount = 0;
    let errorCount = 0;
    
    // Parse CSV
    const stream = Readable.from(req.file.buffer);
    
    await new Promise((resolve, reject) => {
      stream
        .pipe(csvParser())
        .on('data', (row) => {
          results.push(row);
        })
        .on('end', resolve)
        .on('error', reject);
    });
    
    // Process each row
    for (let i = 0; i < results.length; i++) {
      const row = results[i];
      
      try {
        // Map CSV columns to database columns
        const customerData = {
          firstname: row.firstname || row.first_name || row.FirstName || '',
          lastname: row.lastname || row.last_name || row.LastName || '',
          email: row.email || row.Email || null,
          mobile_number: row.mobile_number || row.phone || row.Phone || row.mobile || null,
          whatsapp_number: row.whatsapp_number || row.whatsapp || null,
          date_of_birth: row.date_of_birth || row.dob || row.birthday || null,
          anniversary_date: row.anniversary_date || row.anniversary || null,
          address_line1: row.address_line1 || row.address1 || row.address || null,
          address_line2: row.address_line2 || row.address2 || null,
          city: row.city || row.City || null,
          state: row.state || row.State || null,
          zip: row.zip || row.zipcode || row.postal_code || null,
          country: row.country || 'US'
        };
        
        // Validate
        const validation = validateCustomerData(customerData);
        if (!validation.valid) {
          errors.push({
            row: i + 1,
            data: row,
            errors: validation.errors
          });
          errorCount++;
          continue;
        }
        
        // Format phone
        if (customerData.mobile_number) {
          customerData.mobile_number = formatUSPhone(customerData.mobile_number);
        }
        
        // Insert customer
        const query = `
          INSERT INTO app.customers (
            organization_id, user_id, firstname, lastname, email, mobile_number,
            whatsapp_number, date_of_birth, anniversary_date, address_line1,
            address_line2, city, state, zip, country, source, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'CSV Import', NOW(), NOW()
          )
          ON CONFLICT (organization_id, email) WHERE email IS NOT NULL
          DO UPDATE SET
            firstname = EXCLUDED.firstname,
            lastname = EXCLUDED.lastname,
            mobile_number = COALESCE(EXCLUDED.mobile_number, app.customers.mobile_number),
            updated_at = NOW()
          RETURNING id
        `;
        
        const values = [
          organizationId, userId,
          customerData.firstname, customerData.lastname, customerData.email,
          customerData.mobile_number, customerData.whatsapp_number,
          customerData.date_of_birth, customerData.anniversary_date,
          customerData.address_line1, customerData.address_line2,
          customerData.city, customerData.state, customerData.zip, customerData.country
        ];
        
        await pool.query(query, values);
        successCount++;
        
      } catch (error: any) {
        console.error(`Error processing row ${i + 1}:`, error);
        errors.push({
          row: i + 1,
          data: row,
          errors: [error.message]
        });
        errorCount++;
      }
    }

    res.json({
      message: 'CSV upload completed',
      summary: {
        total: results.length,
        success: successCount,
        errors: errorCount
      },
      errors: errors.length > 0 ? errors : undefined
    });
    
  } catch (error) {
    console.error('Error uploading CSV:', error);
    res.status(500).json({ error: 'Failed to upload CSV file' });
  }
});

/**
 * GET /api/customers/:id
 * Get a single customer by ID
 */
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    const { id } = req.params;
    
    const query = `
      SELECT 
        c.*,
        (
          SELECT json_agg(json_build_object(
            'id', pt.id,
            'transaction_id', pt.transaction_id,
            'transaction_date', pt.transaction_date,
            'total_amount', pt.total_amount,
            'items', pt.items,
            'pos_system', pt.pos_system
          ) ORDER BY pt.transaction_date DESC)
          FROM app.pos_transactions pt
          WHERE pt.customer_id = c.id
          LIMIT 10
        ) as recent_transactions
      FROM app.customers c
      WHERE c.id = $1 AND c.organization_id = $2
    `;
    
    const result = await pool.query(query, [id, organizationId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    res.json({ customer: result.rows[0] });
    
  } catch (error) {
    console.error('Error fetching customer:', error);
    res.status(500).json({ error: 'Failed to fetch customer' });
  }
});

/**
 * PUT /api/customers/:id
 * Update a customer
 */
router.put('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    const { id } = req.params;
    const updates = req.body;
    
    // Format phone if provided
    if (updates.mobile_number) {
      updates.mobile_number = formatUSPhone(updates.mobile_number);
    }
    
    // Build UPDATE query dynamically
    const allowedFields = [
      'firstname', 'lastname', 'email', 'mobile_number', 'whatsapp_number',
      'date_of_birth', 'anniversary_date', 'address_line1', 'address_line2',
      'city', 'state', 'zip', 'country', 'segment', 'is_blocked'
    ];
    
    const setClause: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;
    
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        setClause.push(`${field} = $${paramIndex}`);
        values.push(updates[field]);
        paramIndex++;
      }
    }
    
    if (setClause.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    setClause.push(`updated_at = NOW()`);
    
    values.push(id, organizationId);
    
    const query = `
      UPDATE app.customers
      SET ${setClause.join(', ')}
      WHERE id = $${paramIndex} AND organization_id = $${paramIndex + 1}
      RETURNING *
    `;
    
    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({
      message: 'Customer updated successfully',
      customer: result.rows[0]
    });
    
  } catch (error: any) {
    console.error('Error updating customer:', error);
    
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Email or mobile number already exists' });
    }
    
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

/**
 * DELETE /api/customers/:id
 * Delete a customer
 */
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    const { id } = req.params;
    
    const query = `
      DELETE FROM app.customers
      WHERE id = $1 AND organization_id = $2
      RETURNING id
    `;
    
    const result = await pool.query(query, [id, organizationId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    res.json({ message: 'Customer deleted successfully' });
    
  } catch (error) {
    console.error('Error deleting customer:', error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

export default router;