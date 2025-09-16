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
router.get('/integrations', async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const result = await query(
      'SELECT app.get_user_pos_integrations($1) as integrations',
      [userEmail]
    );
    
    const integrations = result.rows[0].integrations;
    
    res.json({ 
      ok: true, 
      data: integrations 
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
router.get('/clients', async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const { integration_id } = req.query;

    const result = await query(
      'SELECT app.get_user_pos_clients($1, $2) as clients',
      [userEmail, integration_id || null]
    );
    
    const clients = result.rows[0].clients;
    
    res.json({ 
      ok: true, 
      data: clients 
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
router.post('/integrations/:id/sync', async (req, res) => {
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

    // Create sync log
    const syncLogResult = await query(
      `INSERT INTO app.pos_sync_logs (pos_integration_id, sync_type, status)
       VALUES ($1, $2, 'started')
       RETURNING *`,
      [id, sync_type]
    );

    const syncLogId = syncLogResult.rows[0].id;

    // Update integration sync status
    await query(
      `UPDATE app.user_pos_integrations 
       SET sync_status = 'syncing', updated_at = NOW()
       WHERE id = $1`,
      [id]
    );

    // Simulate sync process (in real implementation, this would call POS APIs)
    setTimeout(async () => {
      try {
        // Simulate successful sync
        await query(
          `UPDATE app.pos_sync_logs 
           SET status = 'success', records_processed = 10, records_created = 5, records_updated = 3, records_failed = 2,
               completed_at = NOW(), duration_seconds = 30
           WHERE id = $1`,
          [syncLogId]
        );

        await query(
          `UPDATE app.user_pos_integrations 
           SET sync_status = 'success', last_sync_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [id]
        );
      } catch (error) {
        console.error('Error updating sync status:', error);
      }
    }, 2000);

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
router.get('/integrations/:id/sync-logs', async (req, res) => {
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
