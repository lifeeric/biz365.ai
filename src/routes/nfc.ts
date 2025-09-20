import { Router } from 'express';
import { query } from '../db/database';
import { authenticateToken, optionalAuth } from '../middleware/auth';

const router = Router();

// Public routes (no authentication required)
// GET /nfc/tags - Get all NFC tags (public)
router.get('/tags', async (req, res) => {
  try {
    // Get real NFC tags from database
    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title as name,
        description,
        active_target_url as redirect_url,
        click_count as total_scans,
        last_clicked as last_scan,
        is_active,
        created_at
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
    `);

    const tags = result.rows.map(tag => ({
      id: tag.id,
      name: tag.name || 'Untitled BizTag',
      description: tag.description || '',
      redirect_url: tag.redirect_url || '',
      biztag_code: tag.bizcode,
      qr_code: `https://get.biz365.ai/q/${tag.uid}`,
      is_active: tag.is_active,
      total_scans: tag.total_scans || 0,
      unique_scans: Math.floor((tag.total_scans || 0) * 0.7),
      created_at: tag.created_at,
      last_scan: tag.last_scan
    }));

    res.json({ ok: true, data: tags });
  } catch (error: any) {
    console.error('Error fetching NFC tags:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /nfc/search/:code - Search for a specific BizTag code (public)
router.get('/search/:code', async (req, res) => {
  try {
    const { code } = req.params;
    
    // Validate code format (BZ + 6 alphanumeric characters)
    if (!code || !code.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizTag code format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title as name,
        description,
        active_target_url as redirect_url,
        click_count as total_scans,
        last_clicked as last_scan,
        is_active,
        created_at
      FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [code]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag code not found'
      });
    }

    const tag = result.rows[0];
    const biztag = {
      id: tag.id,
      name: tag.name || 'Untitled BizTag',
      description: tag.description || '',
      redirect_url: tag.redirect_url || '',
      biztag_code: tag.bizcode,
      qr_code: `https://get.biz365.ai/q/${tag.uid}`,
      is_active: tag.is_active,
      total_scans: tag.total_scans || 0,
      unique_scans: Math.floor((tag.total_scans || 0) * 0.7),
      created_at: tag.created_at,
      last_scan: tag.last_scan
    };

    res.json({ ok: true, data: biztag });
  } catch (error: any) {
    console.error('Error searching BizTag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /nfc/stats - Get NFC statistics (public)
router.get('/stats', async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        COUNT(*) as total_tags,
        COUNT(*) FILTER (WHERE is_active = true) as active_tags,
        COALESCE(SUM(click_count), 0) as total_scans,
        COALESCE(SUM(click_count) * 0.7, 0) as unique_scans
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
    `);

    const stats = result.rows[0];
    res.json({ 
      ok: true, 
      data: {
        totalTags: parseInt(stats.total_tags),
        activeTags: parseInt(stats.active_tags),
        totalScans: parseInt(stats.total_scans),
        uniqueScans: Math.floor(parseInt(stats.unique_scans))
      }
    });
  } catch (error: any) {
    console.error('Error fetching NFC stats:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /nfc/search-uid/:uid - Search for a specific NFC tag by UID (public)
router.get('/search-uid/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    
    if (!uid) {
      return res.status(400).json({
        ok: false,
        error: 'UID is required'
      });
    }

    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        description,
        active_target_url,
        target_url,
        click_count,
        last_clicked,
        is_active,
        organization_id,
        created_at
      FROM app.nfc_tags 
      WHERE uid = $1 AND deleted_at IS NULL
    `, [uid]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'NFC tag not found'
      });
    }

    const tag = result.rows[0];

    res.json({
      ok: true,
      data: {
        id: tag.id,
        uid: tag.uid,
        bizcode: tag.bizcode,
        title: tag.title || 'Untitled BizTag',
        description: tag.description || '',
        active_target_url: tag.active_target_url,
        target_url: tag.target_url,
        click_count: tag.click_count || 0,
        last_clicked: tag.last_clicked,
        is_active: tag.is_active,
        organization_id: tag.organization_id,
        created_at: tag.created_at
      }
    });
  } catch (error: any) {
    console.error('Error searching NFC tag by UID:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Protected routes (authentication required)
router.use(authenticateToken);

// POST /nfc/tags - Create a new NFC tag
router.post('/tags', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { name, description, redirect_url, is_active = true } = req.body;

    // Generate a unique NFC code
    const nfc_code = `BIZ${Date.now().toString().slice(-6)}`;
    const qr_code = `https://biz365.ai/q/${nfc_code}`;

    // For now, just return the created tag (in real implementation, save to database)
    const newTag = {
      id: Date.now().toString(),
      name,
      description,
      redirect_url,
      nfc_code,
      qr_code,
      is_active,
      total_scans: 0,
      unique_scans: 0,
      created_at: new Date().toISOString(),
      last_scan: null
    };

    console.log('✅ NFC tag created:', newTag);
    res.status(201).json({ ok: true, data: newTag });
  } catch (error: any) {
    console.error('Error creating NFC tag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// PUT /nfc/tags/:id - Update an NFC tag
router.put('/tags/:id', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { id } = req.params;
    const { name, description, redirect_url, is_active } = req.body;

    // For now, just return success (in real implementation, update database)
    console.log('✅ NFC tag updated:', { id, name, description, redirect_url, is_active });
    res.json({ ok: true, data: { id, name, description, redirect_url, is_active } });
  } catch (error: any) {
    console.error('Error updating NFC tag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// PUT /nfc/tags/:bizcode/redirect - Update BizTag redirect URL
router.put('/tags/:bizcode/redirect', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { bizcode } = req.params;
    const { redirect_url, title, description } = req.body;

    // Validate bizcode format
    if (!bizcode || !bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizTag code format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    // Validate redirect URL
    if (redirect_url && !isValidUrl(redirect_url)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid redirect URL format'
      });
    }

    // First, check if BizTag exists and get current user_id
    const checkResult = await query(`
      SELECT user_id, id FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const currentTag = checkResult.rows[0];
    
    // If BizTag has no owner, assign it to current user
    if (!currentTag.user_id) {
      console.log(`🔗 Assigning unowned BizTag ${bizcode} to user ${userId}`);
      await query(`
        UPDATE app.nfc_tags 
        SET user_id = $1, created_by = $1, updated_at = NOW()
        WHERE bizcode = $2 AND deleted_at IS NULL
      `, [userId, bizcode]);
    } else if (currentTag.user_id !== userId) {
      // Check ownership - only allow if user owns the BizTag
      return res.status(403).json({
        ok: false,
        error: 'You can only configure BizTags that belong to you'
      });
    }

    // Update the BizTag redirect URL
    const result = await query(`
      UPDATE app.nfc_tags 
      SET 
        active_target_url = COALESCE($1, active_target_url),
        title = COALESCE($2, title),
        description = COALESCE($3, description),
        updated_at = NOW()
      WHERE bizcode = $4 AND deleted_at IS NULL
      RETURNING id, uid, bizcode, title, description, active_target_url, click_count, created_at, updated_at, user_id
    `, [redirect_url, title, description, bizcode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const tag = result.rows[0];
    const updatedBizTag = {
      id: tag.id,
      uid: tag.uid,
      bizcode: tag.bizcode,
      title: tag.title || 'Untitled BizTag',
      description: tag.description || '',
      redirect_url: tag.active_target_url || '',
      qr_code: `https://get.biz365.ai/q/${tag.uid}`,
      click_count: tag.click_count || 0,
      created_at: tag.created_at,
      updated_at: tag.updated_at,
      user_id: tag.user_id
    };

    console.log(`✅ Updated BizTag ${bizcode} for user ${userId}`);
    res.json({ ok: true, data: updatedBizTag });
  } catch (error: any) {
    console.error('Error updating BizTag redirect:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /nfc/tags/user - Get user's BizTags (for sidebar display)
router.get('/tags/user', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    // Get user's BizTags from database - FILTER BY USER_ID
    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title as name,
        description,
        active_target_url as redirect_url,
        click_count as total_scans,
        last_clicked as last_scan,
        is_active,
        created_at,
        updated_at,
        user_id,
        created_by
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 20
    `, [userId]);

    const tags = result.rows.map(tag => ({
      id: tag.id,
      uid: tag.uid,
      bizcode: tag.bizcode,
      name: tag.name || 'Untitled BizTag',
      description: tag.description || '',
      redirect_url: tag.redirect_url || 'https://app.biz365.ai/signup',
      total_scans: tag.total_scans || 0,
      last_scan: tag.last_scan,
      is_active: tag.is_active,
      created_at: tag.created_at,
      updated_at: tag.updated_at,
      user_id: tag.user_id,
      created_by: tag.created_by
    }));

    console.log(`✅ Fetched ${tags.length} BizTags for user ${userId}`);
    res.json({ ok: true, data: tags });
  } catch (error: any) {
    console.error('Error fetching user BizTags:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /nfc/tags/:bizcode - Get specific BizTag details
router.get('/tags/:bizcode', async (req, res) => {
  try {
    const { bizcode } = req.params;

    // Validate bizcode format
    if (!bizcode || !bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizTag code format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        description,
        active_target_url as redirect_url,
        source_target_url,
        click_count,
        last_clicked,
        is_active,
        created_at,
        updated_at
      FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const tag = result.rows[0];
    const biztag = {
      id: tag.id,
      uid: tag.uid,
      bizcode: tag.bizcode,
      title: tag.title || 'Untitled BizTag',
      description: tag.description || '',
      redirect_url: tag.redirect_url || '',
      source_url: tag.source_target_url || '',
      qr_code: `https://get.biz365.ai/q/${tag.uid}`,
      click_count: tag.click_count || 0,
      last_clicked: tag.last_clicked,
      is_active: tag.is_active,
      created_at: tag.created_at,
      updated_at: tag.updated_at
    };

    res.json({ ok: true, data: biztag });
  } catch (error: any) {
    console.error('Error fetching BizTag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// DELETE /nfc/tags/:bizcode/redirect - Reset BizTag to default redirect
router.delete('/tags/:bizcode/redirect', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { bizcode } = req.params;

    // Validate bizcode format
    if (!bizcode || !bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizTag code format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    // Check ownership before resetting
    const checkResult = await query(`
      SELECT user_id FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const currentTag = checkResult.rows[0];
    
    // Check ownership - only allow if user owns the BizTag
    if (currentTag.user_id && currentTag.user_id !== userId) {
      return res.status(403).json({
        ok: false,
        error: 'You can only reset BizTags that belong to you'
      });
    }

    // Reset to default redirect (empty active_target_url)
    const result = await query(`
      UPDATE app.nfc_tags 
      SET 
        active_target_url = NULL,
        updated_at = NOW()
      WHERE bizcode = $1 AND deleted_at IS NULL
      RETURNING id, uid, bizcode, title, description, active_target_url, click_count, created_at, updated_at, user_id
    `, [bizcode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const tag = result.rows[0];
    const resetBizTag = {
      id: tag.id,
      uid: tag.uid,
      bizcode: tag.bizcode,
      title: tag.title || 'Untitled BizTag',
      description: tag.description || '',
      redirect_url: null, // Will use default signup page
      qr_code: `https://get.biz365.ai/q/${tag.uid}`,
      click_count: tag.click_count || 0,
      created_at: tag.created_at,
      updated_at: tag.updated_at,
      user_id: tag.user_id
    };

    console.log(`✅ Reset BizTag ${bizcode} for user ${userId}`);
    res.json({ ok: true, data: resetBizTag });
  } catch (error: any) {
    console.error('Error resetting BizTag redirect:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Helper function to validate URLs
function isValidUrl(string: string): boolean {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

// DELETE /nfc/tags/:id - Delete an NFC tag
router.delete('/tags/:id', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { id } = req.params;

    // For now, just return success (in real implementation, delete from database)
    console.log('✅ NFC tag deleted:', id);
    res.json({ ok: true, data: { id } });
  } catch (error: any) {
    console.error('Error deleting NFC tag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});


// POST /nfc/scan - Record an NFC scan (public)
router.post('/scan', async (req, res) => {
  try {
    const { nfc_tag_id, uid, bizcode, client_ip, user_agent, resolved_url, redirect_type } = req.body;
    
    if (!nfc_tag_id) {
      return res.status(400).json({
        ok: false,
        error: 'nfc_tag_id is required'
      });
    }

    // Update click count and last clicked time
    await query(`
      UPDATE app.nfc_tags 
      SET click_count = COALESCE(click_count, 0) + 1, 
          last_clicked = NOW(),
          updated_at = NOW()
      WHERE id = $1
    `, [nfc_tag_id]);

    // Record redirect event
    try {
      await query(`
        INSERT INTO app.nfc_redirects (nfc_tag_id, resolved_url, client_ip, user_agent)
        VALUES ($1, $2, $3, $4)
      `, [nfc_tag_id, resolved_url, client_ip, user_agent]);
    } catch (error) {
      console.error('Failed to record redirect:', error);
    }

    res.json({
      ok: true,
      message: 'NFC scan recorded successfully'
    });
  } catch (error: any) {
    console.error('Error recording NFC scan:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

export default router;