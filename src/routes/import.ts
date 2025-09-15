import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import Database from '../lib/database';

interface BizCode {
  BIZCODE: string;
  UID: string;
  TARGET_URL: string;
}

const router = Router();
const db = Database;

// CSV import endpoint for BizCodes
router.post('/bizcodes-csv', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { csvData } = req.body;

    if (!csvData || typeof csvData !== 'string') {
      return res.status(400).json({ error: 'CSV data is required' });
    }

    // Parse CSV data
    const lines = csvData.trim().split('\n');
    const headers = lines[0].split(',');
    
    // Validate headers
    if (!headers.includes('BIZCODE') || !headers.includes('UID') || !headers.includes('TARGET_URL')) {
      return res.status(400).json({ 
        error: 'CSV must contain BIZCODE, UID, and TARGET_URL columns' 
      });
    }

    const bizCodes: BizCode[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',');
      if (values.length >= 3) {
        bizCodes.push({
          BIZCODE: values[0].trim(),
          UID: values[1].trim(),
          TARGET_URL: values[2].trim()
        });
      }
    }

    if (bizCodes.length === 0) {
      return res.status(400).json({ error: 'No valid data found in CSV' });
    }

    if (bizCodes.length > 500) {
      return res.status(400).json({ error: 'Maximum 500 BizCodes allowed per import' });
    }

    // Import NFC tags
    const results = await db.transaction(async (client: any) => {
      const created = [];
      const updated = [];
      const errors = [];

      for (let i = 0; i < bizCodes.length; i++) {
        const bizCode = bizCodes[i];
        
        try {
          if (!bizCode.UID || !bizCode.TARGET_URL) {
            errors.push({ 
              index: i, 
              bizcode: bizCode.BIZCODE, 
              error: 'UID and TARGET_URL are required' 
            });
            continue;
          }

          // Check if UID already exists
          const existing = await client.query(
            'SELECT id FROM nfc_tags WHERE uid = $1 AND org_id = $2',
            [bizCode.UID, req.user!.orgId]
          );

          if (existing.rows.length > 0) {
            // Update existing
            await client.query(`
              UPDATE nfc_tags 
              SET redirect_url = $1, title = $2, description = $3, updated_at = CURRENT_TIMESTAMP
              WHERE uid = $4 AND org_id = $5
            `, [
              bizCode.TARGET_URL,
              `BizCode ${bizCode.BIZCODE}`,
              `NFC tag for BizCode ${bizCode.BIZCODE}`,
              bizCode.UID,
              req.user!.orgId
            ]);
            updated.push({ index: i, bizcode: bizCode.BIZCODE, uid: bizCode.UID });
          } else {
            // Create new
            const result = await client.query(`
              INSERT INTO nfc_tags (org_id, uid, redirect_url, title, description, is_active)
              VALUES ($1, $2, $3, $4, $5, $6)
              RETURNING id, uid, redirect_url
            `, [
              req.user!.orgId,
              bizCode.UID,
              bizCode.TARGET_URL,
              `BizCode ${bizCode.BIZCODE}`,
              `NFC tag for BizCode ${bizCode.BIZCODE}`,
              true
            ]);
            created.push({ index: i, bizcode: bizCode.BIZCODE, uid: bizCode.UID, id: result.rows[0].id });
          }
        } catch (error) {
          errors.push({ 
            index: i, 
            bizcode: bizCode.BIZCODE, 
            error: error instanceof Error ? error.message : 'Unknown error' 
          });
        }
      }

      return { created, updated, errors };
    });

    res.json({
      message: 'BizCodes import completed',
      summary: {
        total: bizCodes.length,
        created: results.created.length,
        updated: results.updated.length,
        errors: results.errors.length
      },
      details: {
        created: results.created,
        updated: results.updated,
        errors: results.errors
      }
    });

  } catch (error) {
    console.error('BizCodes CSV import error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get import status
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_tags,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_tags,
        COUNT(CASE WHEN click_count > 0 THEN 1 END) as clicked_tags,
        SUM(click_count) as total_clicks
      FROM nfc_tags 
      WHERE org_id = $1
    `, [req.user!.orgId]);

    const recentImports = await db.query(`
      SELECT 
        COUNT(*) as recent_imports
      FROM nfc_tags 
      WHERE org_id = $1 AND created_at >= CURRENT_DATE - INTERVAL '7 days'
    `, [req.user!.orgId]);

    return res.json({
      stats: {
        totalTags: parseInt(stats.rows[0].total_tags),
        activeTags: parseInt(stats.rows[0].active_tags),
        clickedTags: parseInt(stats.rows[0].clicked_tags),
        totalClicks: parseInt(stats.rows[0].total_clicks) || 0,
        recentImports: parseInt(recentImports.rows[0].recent_imports)
      }
    });

  } catch (error) {
    console.error('Get import status error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk activate/deactivate tags
router.post('/bulk-toggle', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { uids, isActive } = req.body;

    if (!Array.isArray(uids) || uids.length === 0) {
      return res.status(400).json({ error: 'UIDs array is required' });
    }

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'isActive must be a boolean' });
    }

    if (uids.length > 500) {
      return res.status(400).json({ error: 'Maximum 500 UIDs allowed per operation' });
    }

    const result = await db.query(`
      UPDATE nfc_tags 
      SET is_active = $1, updated_at = CURRENT_TIMESTAMP
      WHERE uid = ANY($2) AND org_id = $3
      RETURNING uid, is_active
    `, [isActive, uids, req.user!.orgId]);

    return res.json({
      message: `${isActive ? 'Activated' : 'Deactivated'} ${result.rows.length} NFC tags`,
      updated: result.rows
    });

  } catch (error) {
    console.error('Bulk toggle error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
