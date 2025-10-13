import { Router } from 'express';
import { query } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Middleware to ensure user is authenticated
router.use(authenticateToken);

// Get all available POS providers
router.get('/providers', async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM app.pos_providers WHERE is_active = true ORDER BY display_name',
      []
    );
    
    res.json({ 
      ok: true, 
      data: result.rows 
    });
  } catch (error: any) {
    console.error('Error fetching POS providers:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Get user's POS integrations
router.get('/integrations', authenticateToken, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    // Get user ID first
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Get integrations with provider details
    const result = await query(`
      SELECT 
        upi.id,
        upi.integration_name,
        upi.pos_provider_id,
        pp.name as provider_name,
        pp.display_name as provider_display_name,
        upi.api_key,
        upi.api_secret,
        upi.webhook_url,
        upi.settings,
        upi.is_active,
        COALESCE(upi.sync_status, 'idle') as sync_status,
        upi.last_sync_at,
        upi.created_at,
        upi.updated_at
      FROM app.user_pos_integrations upi
      JOIN app.pos_providers pp ON upi.pos_provider_id = pp.id
      WHERE upi.user_id = $1 
        AND upi.deleted_at IS NULL
        AND pp.is_active = true
      ORDER BY upi.created_at DESC
    `, [userId]);
    
    res.json({ 
      ok: true, 
      data: result.rows 
    });
  } catch (error: any) {
    console.error('Error fetching user POS integrations:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Create new POS integration
router.post('/integrations', async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { pos_provider_id, integration_name, api_key, api_secret, webhook_url, settings } = req.body;

    if (!pos_provider_id || !integration_name) {
      return res.status(400).json({ 
        ok: false, 
        error: 'POS provider ID and integration name are required' 
      });
    }

    // Get user ID
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Create integration
    const result = await query(
      `INSERT INTO app.user_pos_integrations 
       (user_id, pos_provider_id, integration_name, api_key, api_secret, webhook_url, settings)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [userId, pos_provider_id, integration_name, api_key, api_secret, webhook_url, settings || {}]
    );

    res.json({ 
      ok: true, 
      data: result.rows[0] 
    });
  } catch (error: any) {
    console.error('Error creating POS integration:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Update POS integration
router.put('/integrations/:id', async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { id } = req.params;
    const { integration_name, api_key, api_secret, webhook_url, settings, is_active } = req.body;

    // Get user ID
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Update integration
    const result = await query(
      `UPDATE app.user_pos_integrations 
       SET integration_name = COALESCE($1, integration_name),
           api_key = COALESCE($2, api_key),
           api_secret = COALESCE($3, api_secret),
           webhook_url = COALESCE($4, webhook_url),
           settings = COALESCE($5, settings),
           is_active = COALESCE($6, is_active),
           updated_at = NOW()
       WHERE id = $7 AND user_id = $8 AND deleted_at IS NULL
       RETURNING *`,
      [integration_name, api_key, api_secret, webhook_url, settings, is_active, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Integration not found' });
    }

    res.json({ 
      ok: true, 
      data: result.rows[0] 
    });
  } catch (error: any) {
    console.error('Error updating POS integration:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Delete POS integration
router.delete('/integrations/:id', async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { id } = req.params;

    // Get user ID
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Soft delete integration
    const result = await query(
      `UPDATE app.user_pos_integrations 
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
       RETURNING *`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Integration not found' });
    }

    res.json({ 
      ok: true, 
      message: 'Integration deleted successfully' 
    });
  } catch (error: any) {
    console.error('Error deleting POS integration:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Get POS clients
router.get('/clients', authenticateToken, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { integration_id } = req.query;

    // Get user ID first
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Check if pos_clients table exists
    const tableExists = await query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'pos_clients'
      )
    `);

    if (!tableExists.rows[0].exists) {
      // Return empty array if table doesn't exist yet
      return res.json({ 
        ok: true, 
        data: [] 
      });
    }

    // Get clients with integration details
    const result = await query(`
      SELECT 
        pc.id,
        pc.pos_integration_id as integration_id,
        pc.client_name,
        pc.client_id,
        pc.email,
        pc.phone,
        pc.address,
        pc.total_orders,
        pc.total_spent,
        pc.last_order_date,
        pc.status,
        pc.created_at,
        pc.updated_at,
        upi.integration_name,
        pp.display_name as provider_name
      FROM app.pos_clients pc
      JOIN app.user_pos_integrations upi ON pc.pos_integration_id = upi.id
      JOIN app.pos_providers pp ON upi.pos_provider_id = pp.id
      WHERE upi.user_id = $1 
        AND pc.deleted_at IS NULL
        AND upi.deleted_at IS NULL
        AND ($2::uuid IS NULL OR pc.pos_integration_id = $2)
      ORDER BY pc.last_order_date DESC NULLS LAST, pc.created_at DESC
    `, [userId, integration_id || null]);
    
    res.json({ 
      ok: true, 
      data: result.rows 
    });
  } catch (error: any) {
    console.error('Error fetching POS clients:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Sync POS data
router.post('/integrations/:id/sync', authenticateToken, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { id } = req.params;
    const { sync_type = 'clients' } = req.body;

    // Get user ID
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Get integration details
    const integrationResult = await query(
      `SELECT upi.*, pp.name as provider_name, pp.display_name as provider_display_name
       FROM app.user_pos_integrations upi
       JOIN app.pos_providers pp ON upi.pos_provider_id = pp.id
       WHERE upi.id = $1 AND upi.user_id = $2 AND upi.deleted_at IS NULL`,
      [id, userId]
    );

    if (integrationResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Integration not found' });
    }

    const integration = integrationResult.rows[0];

    // Create sync log (handle missing table gracefully)
    let syncLogId = null;
    try {
      const syncLogResult = await query(
        `INSERT INTO app.pos_sync_logs (pos_integration_id, sync_type, status)
         VALUES ($1, $2, 'started')
         RETURNING *`,
        [id, sync_type]
      );
      syncLogId = syncLogResult.rows[0].id;
    } catch (error) {
      console.warn('pos_sync_logs table not found, skipping sync log creation');
      // Continue without sync log
    }

    // Update integration sync status (handle missing column gracefully)
    try {
      await query(
        `UPDATE app.user_pos_integrations 
         SET sync_status = 'syncing', updated_at = NOW()
         WHERE id = $1`,
        [id]
      );
    } catch (error) {
      // If sync_status column doesn't exist, just update the timestamp
      console.warn('sync_status column not found, updating timestamp only');
      await query(
        `UPDATE app.user_pos_integrations 
         SET updated_at = NOW()
         WHERE id = $1`,
        [id]
      );
    }

    // Start async sync process (in real implementation, this would call POS APIs)
    // For now, we'll process any existing POS clients and import them as customers
    setTimeout(async () => {
      try {
        let recordsProcessed = 0;
        let recordsCreated = 0;
        let recordsUpdated = 0;
        let recordsFailed = 0;

        // Import POS clients as customers
        if (sync_type === 'clients' || sync_type === 'all') {
          try {
            // Get POS clients from this integration
            const clientsResult = await query(`
              SELECT * FROM app.pos_clients
              WHERE pos_integration_id = $1 AND deleted_at IS NULL
            `, [id]);

            for (const client of clientsResult.rows) {
              try {
                recordsProcessed++;

                // Format phone number
                const formatPhone = (phone: string) => {
                  if (!phone) return null;
                  const digits = phone.replace(/\D/g, '');
                  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
                  if (digits.length === 10) return `+1${digits}`;
                  return phone;
                };

                const mobileNumber = formatPhone(client.phone);

                // Upsert customer in customers table
                const customerResult = await query(`
                  INSERT INTO app.customers (
                    organization_id,
                    user_id,
                    firstname,
                    lastname,
                    email,
                    mobile_number,
                    address_line1,
                    source,
                    order_count,
                    lifetime_value,
                    last_order_at,
                    created_at,
                    updated_at
                  ) VALUES (
                    (SELECT organization_id FROM app.users WHERE id = $1),
                    $1,
                    $2,
                    '',
                    $3,
                    $4,
                    $5,
                    'POS',
                    $6,
                    $7,
                    $8,
                    NOW(),
                    NOW()
                  )
                  ON CONFLICT (organization_id, email) WHERE email IS NOT NULL
                  DO UPDATE SET
                    mobile_number = COALESCE(EXCLUDED.mobile_number, app.customers.mobile_number),
                    address_line1 = COALESCE(EXCLUDED.address_line1, app.customers.address_line1),
                    order_count = EXCLUDED.order_count,
                    lifetime_value = EXCLUDED.lifetime_value,
                    last_order_at = EXCLUDED.last_order_at,
                    updated_at = NOW()
                  RETURNING id, (xmax = 0) AS inserted
                `, [
                  userId,
                  client.client_name || 'POS Customer',
                  client.email,
                  mobileNumber,
                  client.address,
                  client.total_orders || 0,
                  client.total_spent || 0,
                  client.last_order_date
                ]);

                if (customerResult.rows[0].inserted) {
                  recordsCreated++;
                } else {
                  recordsUpdated++;
                }
              } catch (clientError) {
                console.error('Error importing POS client as customer:', clientError);
                recordsFailed++;
              }
            }
          } catch (error) {
            console.warn('Error fetching POS clients for import:', error);
          }
        }

        // Update sync log with results
        if (syncLogId) {
          try {
            await query(
              `UPDATE app.pos_sync_logs 
               SET status = 'success', 
                   records_processed = $2, 
                   records_created = $3, 
                   records_updated = $4, 
                   records_failed = $5,
                   completed_at = NOW(), 
                   duration_seconds = EXTRACT(EPOCH FROM (NOW() - started_at))
               WHERE id = $1`,
              [syncLogId, recordsProcessed, recordsCreated, recordsUpdated, recordsFailed]
            );
          } catch (error) {
            console.warn('pos_sync_logs table not found, skipping sync log update');
          }
        }

        // Update integration with sync completion
        try {
          await query(
            `UPDATE app.user_pos_integrations 
             SET sync_status = 'success', last_sync_at = NOW(), updated_at = NOW()
             WHERE id = $1`,
            [id]
          );
        } catch (error) {
          console.warn('sync_status or last_sync_at columns not found, updating timestamp only');
          await query(
            `UPDATE app.user_pos_integrations 
             SET updated_at = NOW()
             WHERE id = $1`,
            [id]
          );
        }

        console.log(`✅ POS sync completed: ${recordsCreated} created, ${recordsUpdated} updated, ${recordsFailed} failed`);
      } catch (error) {
        console.error('Error in POS sync process:', error);
        
        // Mark sync as failed
        if (syncLogId) {
          try {
            await query(
              `UPDATE app.pos_sync_logs 
               SET status = 'failed', error_message = $2, completed_at = NOW()
               WHERE id = $1`,
              [syncLogId, error instanceof Error ? error.message : String(error)]
            );
          } catch (logError) {
            console.error('Error updating sync log:', logError);
          }
        }

        try {
          await query(
            `UPDATE app.user_pos_integrations 
             SET sync_status = 'failed', updated_at = NOW()
             WHERE id = $1`,
            [id]
          );
        } catch (statusError) {
          console.error('Error updating sync status:', statusError);
        }
      }
    }, 100); // Start immediately

    res.json({ 
      ok: true, 
      message: 'Sync started successfully',
      sync_log_id: syncLogId
    });
  } catch (error: any) {
    console.error('Error starting POS sync:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

// Get sync logs for an integration
router.get('/integrations/:id/sync-logs', authenticateToken, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { id } = req.params;

    // Get user ID
    const userResult = await query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'User not found' });
    }

    const userId = userResult.rows[0].id;

    // Verify integration belongs to user
    const integrationResult = await query(
      'SELECT id FROM app.user_pos_integrations WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
      [id, userId]
    );

    if (integrationResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Integration not found' });
    }

    // Check if pos_sync_logs table exists
    const tableExists = await query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'pos_sync_logs'
      )
    `);

    if (!tableExists.rows[0].exists) {
      // Return empty array if table doesn't exist yet
      return res.json({ 
        ok: true, 
        data: [] 
      });
    }

    // Get sync logs
    const result = await query(
      `SELECT * FROM app.pos_sync_logs 
       WHERE pos_integration_id = $1 
       ORDER BY started_at DESC 
       LIMIT 50`,
      [id]
    );

    res.json({ 
      ok: true, 
      data: result.rows 
    });
  } catch (error: any) {
    console.error('Error fetching sync logs:', error);
    res.status(500).json({ 
      ok: false, 
      error: error.message 
    });
  }
});

export default router;
