import { Router, Request, Response } from 'express';
import { Pool } from 'pg';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/**
 * Helper function to format US phone number
 */
function formatUSPhone(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  return phone;
}

/**
 * POST /api/pos-import/customers
 * Import customers from POS system with transaction history
 */
router.post('/customers', authenticateToken, async (req: Request, res: Response) => {
  const client = await pool.connect();
  
  try {
    const { organizationId, userId } = (req as any).user;
    const { customers, pos_system = 'Unknown POS' } = req.body;
    
    if (!Array.isArray(customers) || customers.length === 0) {
      return res.status(400).json({ error: 'customers array is required' });
    }
    
    await client.query('BEGIN');
    
    const results = {
      total: customers.length,
      customersCreated: 0,
      customersUpdated: 0,
      transactionsImported: 0,
      errors: [] as any[]
    };
    
    for (let i = 0; i < customers.length; i++) {
      const customerData = customers[i];
      
      try {
        // Format phone numbers
        const mobileNumber = customerData.mobile_number || customerData.phone 
          ? formatUSPhone(customerData.mobile_number || customerData.phone)
          : null;
        
        // Upsert customer
        const customerQuery = `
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
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'POS', NOW(), NOW()
          )
          ON CONFLICT (organization_id, email) WHERE email IS NOT NULL
          DO UPDATE SET
            firstname = COALESCE(EXCLUDED.firstname, app.customers.firstname),
            lastname = COALESCE(EXCLUDED.lastname, app.customers.lastname),
            mobile_number = COALESCE(EXCLUDED.mobile_number, app.customers.mobile_number),
            address_line1 = COALESCE(EXCLUDED.address_line1, app.customers.address_line1),
            address_line2 = COALESCE(EXCLUDED.address_line2, app.customers.address_line2),
            city = COALESCE(EXCLUDED.city, app.customers.city),
            state = COALESCE(EXCLUDED.state, app.customers.state),
            zip = COALESCE(EXCLUDED.zip, app.customers.zip),
            updated_at = NOW()
          RETURNING id, (xmax = 0) AS inserted
        `;
        
        const customerValues = [
          organizationId,
          userId,
          customerData.firstname || customerData.first_name || '',
          customerData.lastname || customerData.last_name || '',
          customerData.email || null,
          mobileNumber,
          customerData.whatsapp_number || null,
          customerData.date_of_birth || null,
          customerData.anniversary_date || null,
          customerData.address_line1 || customerData.address || null,
          customerData.address_line2 || null,
          customerData.city || null,
          customerData.state || null,
          customerData.zip || customerData.zipcode || null,
          customerData.country || 'US'
        ];
        
        const customerResult = await client.query(customerQuery, customerValues);
        const customerId = customerResult.rows[0].id;
        const wasInserted = customerResult.rows[0].inserted;
        
        if (wasInserted) {
          results.customersCreated++;
        } else {
          results.customersUpdated++;
        }
        
        // Import transactions if provided
        if (customerData.transactions && Array.isArray(customerData.transactions)) {
          for (const transaction of customerData.transactions) {
            try {
              const transactionQuery = `
                INSERT INTO app.pos_transactions (
                  organization_id,
                  customer_id,
                  transaction_id,
                  transaction_date,
                  transaction_type,
                  subtotal,
                  tax_amount,
                  discount_amount,
                  total_amount,
                  currency,
                  payment_method,
                  payment_status,
                  store_location,
                  register_number,
                  cashier_id,
                  cashier_name,
                  items,
                  customer_email,
                  customer_phone,
                  customer_name,
                  loyalty_points_earned,
                  loyalty_points_redeemed,
                  rewards_applied,
                  notes,
                  metadata,
                  pos_system,
                  pos_system_version,
                  import_source,
                  imported_at,
                  created_at,
                  updated_at
                ) VALUES (
                  $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
                  $21, $22, $23, $24, $25, $26, $27, 'POS', NOW(), NOW(), NOW()
                )
                ON CONFLICT (organization_id, transaction_id)
                DO UPDATE SET
                  customer_id = EXCLUDED.customer_id,
                  updated_at = NOW()
                RETURNING id
              `;
              
              const transactionValues = [
                organizationId,
                customerId,
                transaction.transaction_id || transaction.id,
                transaction.transaction_date || transaction.date || new Date(),
                transaction.transaction_type || 'purchase',
                transaction.subtotal || 0,
                transaction.tax_amount || transaction.tax || 0,
                transaction.discount_amount || transaction.discount || 0,
                transaction.total_amount || transaction.total || 0,
                transaction.currency || 'USD',
                transaction.payment_method || null,
                transaction.payment_status || 'completed',
                transaction.store_location || null,
                transaction.register_number || null,
                transaction.cashier_id || null,
                transaction.cashier_name || null,
                JSON.stringify(transaction.items || []),
                customerData.email,
                mobileNumber,
                `${customerData.firstname || ''} ${customerData.lastname || ''}`.trim(),
                transaction.loyalty_points_earned || 0,
                transaction.loyalty_points_redeemed || 0,
                transaction.rewards_applied ? JSON.stringify(transaction.rewards_applied) : null,
                transaction.notes || null,
                transaction.metadata ? JSON.stringify(transaction.metadata) : null,
                pos_system,
                transaction.pos_system_version || null
              ];
              
              await client.query(transactionQuery, transactionValues);
              results.transactionsImported++;
              
            } catch (transError: any) {
              console.error('Error importing transaction:', transError);
              results.errors.push({
                customer: i + 1,
                transaction: transaction.transaction_id,
                error: transError.message
              });
            }
          }
        }
        
        // Update customer statistics based on transactions
        if (customerData.transactions && customerData.transactions.length > 0) {
          const updateStatsQuery = `
            UPDATE app.customers
            SET
              order_count = (
                SELECT COUNT(*) 
                FROM app.pos_transactions 
                WHERE customer_id = $1 AND transaction_type = 'purchase'
              ),
              lifetime_value = (
                SELECT COALESCE(SUM(total_amount), 0)
                FROM app.pos_transactions
                WHERE customer_id = $1 AND transaction_type IN ('purchase', 'exchange')
              ),
              aov = (
                SELECT COALESCE(AVG(total_amount), 0)
                FROM app.pos_transactions
                WHERE customer_id = $1 AND transaction_type = 'purchase'
              ),
              last_order_at = (
                SELECT MAX(transaction_date)
                FROM app.pos_transactions
                WHERE customer_id = $1
              ),
              updated_at = NOW()
            WHERE id = $1
          `;
          
          await client.query(updateStatsQuery, [customerId]);
        }
        
      } catch (customerError: any) {
        console.error(`Error processing customer ${i + 1}:`, customerError);
        results.errors.push({
          customer: i + 1,
          data: customerData,
          error: customerError.message
        });
      }
    }
    
    await client.query('COMMIT');
    
    res.json({
      message: 'POS import completed successfully',
      results
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error importing POS data:', error);
    res.status(500).json({ error: 'Failed to import POS data' });
  } finally {
    client.release();
  }
});

/**
 * GET /api/pos-import/transactions/:customerId
 * Get transaction history for a specific customer
 */
router.get('/transactions/:customerId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    const { customerId } = req.params;
    const { page = '1', limit = '20' } = req.query;
    
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    
    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM app.pos_transactions
      WHERE organization_id = $1 AND customer_id = $2
    `;
    
    const countResult = await pool.query(countQuery, [organizationId, customerId]);
    const total = parseInt(countResult.rows[0].total);
    
    // Get transactions
    const query = `
      SELECT *
      FROM app.pos_transactions
      WHERE organization_id = $1 AND customer_id = $2
      ORDER BY transaction_date DESC
      LIMIT $3 OFFSET $4
    `;
    
    const result = await pool.query(query, [
      organizationId,
      customerId,
      parseInt(limit as string),
      offset
    ]);
    
    res.json({
      transactions: result.rows,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string))
      }
    });
    
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

/**
 * GET /api/pos-import/stats
 * Get POS import statistics
 */
router.get('/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { organizationId } = (req as any).user;
    
    const query = `
      SELECT
        COUNT(DISTINCT customer_id) as total_customers_with_transactions,
        COUNT(*) as total_transactions,
        SUM(total_amount) as total_revenue,
        AVG(total_amount) as average_transaction_value,
        MAX(transaction_date) as last_transaction_date,
        MIN(transaction_date) as first_transaction_date,
        COUNT(DISTINCT pos_system) as pos_systems_count,
        json_agg(DISTINCT pos_system) as pos_systems
      FROM app.pos_transactions
      WHERE organization_id = $1
    `;
    
    const result = await pool.query(query, [organizationId]);
    
    res.json({ stats: result.rows[0] });
    
  } catch (error) {
    console.error('Error fetching POS stats:', error);
    res.status(500).json({ error: 'Failed to fetch POS statistics' });
  }
});

export default router;
