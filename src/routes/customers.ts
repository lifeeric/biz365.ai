import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Get customers
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE c.org_id = $1';
    const values = [req.user!.orgId];
    let paramCount = 2;

    if (search) {
      whereClause += ` AND (
        c.email ILIKE $${paramCount} OR 
        c.first_name ILIKE $${paramCount} OR 
        c.last_name ILIKE $${paramCount} OR 
        c.company ILIKE $${paramCount} OR
        c.phone ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    const customersResult = await db.query(`
      SELECT c.id, c.email, c.phone, c.first_name, c.last_name, c.company, c.metadata, c.created_at, c.updated_at
      FROM customers c
      ${whereClause}
      ORDER BY c.created_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, Number(limit), offset]);

    const countResult = await db.query(`
      SELECT COUNT(*) as total
      FROM customers c
      ${whereClause}
    `, values.slice(0, -2));

    res.json({
      customers: customersResult.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get customers error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get customer by ID
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const customerResult = await db.query(`
      SELECT c.id, c.email, c.phone, c.first_name, c.last_name, c.company, c.metadata, c.created_at, c.updated_at
      FROM customers c
      WHERE c.id = $1 AND c.org_id = $2
    `, [id, req.user!.orgId]);

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({ customer: customerResult.rows[0] });
  } catch (error) {
    console.error('Get customer error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Create customer
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { email, phone, firstName, lastName, company, metadata = {} } = req.body;

    if (!email && !phone) {
      return res.status(400).json({ error: 'Email or phone is required' });
    }

    if (!firstName || !lastName) {
      return res.status(400).json({ error: 'First name and last name are required' });
    }

    // Check if customer already exists (by email or phone)
    if (email) {
      const existingByEmail = await db.query(`
        SELECT id FROM customers WHERE email = $1 AND org_id = $2
      `, [email, req.user!.orgId]);
      
      if (existingByEmail.rows.length > 0) {
        return res.status(409).json({ error: 'Customer with this email already exists' });
      }
    }

    if (phone) {
      const existingByPhone = await db.query(`
        SELECT id FROM customers WHERE phone = $1 AND org_id = $2
      `, [phone, req.user!.orgId]);
      
      if (existingByPhone.rows.length > 0) {
        return res.status(409).json({ error: 'Customer with this phone already exists' });
      }
    }

    const customerResult = await db.query(`
      INSERT INTO customers (org_id, email, phone, first_name, last_name, company, metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, email, phone, first_name, last_name, company, metadata, created_at, updated_at
    `, [req.user!.orgId, email, phone, firstName, lastName, company, JSON.stringify(metadata)]);

    res.status(201).json({
      message: 'Customer created successfully',
      customer: customerResult.rows[0],
    });
  } catch (error) {
    console.error('Create customer error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Update customer
router.put('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { email, phone, firstName, lastName, company, metadata } = req.body;

    // Check if customer exists and belongs to organization
    const customerResult = await db.query(`
      SELECT id FROM customers WHERE id = $1 AND org_id = $2
    `, [id, req.user!.orgId]);

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const updateFields = [];
    const values = [];
    let paramCount = 1;

    if (email !== undefined) {
      // Check if email is already taken by another customer
      if (email) {
        const existingByEmail = await db.query(`
          SELECT id FROM customers WHERE email = $1 AND org_id = $2 AND id != $3
        `, [email, req.user!.orgId, id]);
        
        if (existingByEmail.rows.length > 0) {
          return res.status(409).json({ error: 'Email is already taken by another customer' });
        }
      }
      updateFields.push(`email = $${paramCount++}`);
      values.push(email);
    }

    if (phone !== undefined) {
      // Check if phone is already taken by another customer
      if (phone) {
        const existingByPhone = await db.query(`
          SELECT id FROM customers WHERE phone = $1 AND org_id = $2 AND id != $3
        `, [phone, req.user!.orgId, id]);
        
        if (existingByPhone.rows.length > 0) {
          return res.status(409).json({ error: 'Phone is already taken by another customer' });
        }
      }
      updateFields.push(`phone = $${paramCount++}`);
      values.push(phone);
    }

    if (firstName !== undefined) {
      updateFields.push(`first_name = $${paramCount++}`);
      values.push(firstName);
    }

    if (lastName !== undefined) {
      updateFields.push(`last_name = $${paramCount++}`);
      values.push(lastName);
    }

    if (company !== undefined) {
      updateFields.push(`company = $${paramCount++}`);
      values.push(company);
    }

    if (metadata !== undefined) {
      updateFields.push(`metadata = $${paramCount++}`);
      values.push(JSON.stringify(metadata));
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE customers 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, email, phone, first_name, last_name, company, metadata, created_at, updated_at
    `;

    const result = await db.query(query, values);

    res.json({ customer: result.rows[0] });
  } catch (error) {
    console.error('Update customer error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete customer
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Check if customer exists and belongs to organization
    const customerResult = await db.query(`
      SELECT id FROM customers WHERE id = $1 AND org_id = $2
    `, [id, req.user!.orgId]);

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    await db.query('DELETE FROM customers WHERE id = $1', [id]);

    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    console.error('Delete customer error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk import customers
router.post('/bulk-import', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { customers } = req.body;

    if (!Array.isArray(customers) || customers.length === 0) {
      return res.status(400).json({ error: 'Customers array is required' });
    }

    if (customers.length > 1000) {
      return res.status(400).json({ error: 'Maximum 1000 customers allowed per import' });
    }

    const results = await db.transaction(async (client) => {
      const created = [];
      const errors = [];

      for (let i = 0; i < customers.length; i++) {
        const customer = customers[i];
        const { email, phone, firstName, lastName, company, metadata = {} } = customer;

        try {
          if (!email && !phone) {
            errors.push({ index: i, error: 'Email or phone is required' });
            continue;
          }

          if (!firstName || !lastName) {
            errors.push({ index: i, error: 'First name and last name are required' });
            continue;
          }

          // Check for duplicates
          let duplicateQuery = 'SELECT id FROM customers WHERE org_id = $1 AND (';
          const duplicateValues = [req.user!.orgId];
          let paramCount = 2;

          if (email) {
            duplicateQuery += `email = $${paramCount++}`;
            duplicateValues.push(email);
          }

          if (phone) {
            if (email) duplicateQuery += ' OR ';
            duplicateQuery += `phone = $${paramCount++}`;
            duplicateValues.push(phone);
          }

          duplicateQuery += ')';

          const existing = await client.query(duplicateQuery, duplicateValues);
          if (existing.rows.length > 0) {
            errors.push({ index: i, error: 'Customer already exists' });
            continue;
          }

          const customerResult = await client.query(`
            INSERT INTO customers (org_id, email, phone, first_name, last_name, company, metadata)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id, email, phone, first_name, last_name, company
          `, [req.user!.orgId, email, phone, firstName, lastName, company, JSON.stringify(metadata)]);

          created.push({ index: i, customer: customerResult.rows[0] });
        } catch (error) {
          errors.push({ index: i, error: error instanceof Error ? error.message : 'Unknown error' });
        }
      }

      return { created, errors };
    });

    res.json({
      message: 'Bulk import completed',
      created: results.created.length,
      errors: results.errors.length,
      details: {
        created: results.created,
        errors: results.errors,
      },
    });
  } catch (error) {
    console.error('Bulk import customers error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
