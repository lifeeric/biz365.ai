import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import Database from '../lib/database';

const router = Router();
const db = Database;

// NFC redirect endpoint (public, no auth required)
router.get('/r/:uid', async (req: Request, res: Response) => {
  try {
    const { uid } = req.params;
    const { ref, utm_source, utm_medium, utm_campaign } = req.query;

    // Find NFC tag
    const nfcResult = await db.query(`
      SELECT n.id, n.redirect_url, n.title, n.org_id, n.is_active
      FROM nfc_tags n
      WHERE n.uid = $1
    `, [uid]);

    if (nfcResult.rows.length === 0) {
      return res.status(404).json({ error: 'NFC tag not found' });
    }

    const nfcTag = nfcResult.rows[0];

    if (!nfcTag.is_active) {
      return res.status(410).json({ error: 'NFC tag is inactive' });
    }

    // Build redirect URL with query parameters
    let redirectUrl = nfcTag.redirect_url;
    const urlParams = new URLSearchParams();

    if (ref) urlParams.append('ref', ref as string);
    if (utm_source) urlParams.append('utm_source', utm_source as string);
    if (utm_medium) urlParams.append('utm_medium', utm_medium as string);
    if (utm_campaign) urlParams.append('utm_campaign', utm_campaign as string);

    if (urlParams.toString()) {
      redirectUrl += (redirectUrl.includes('?') ? '&' : '?') + urlParams.toString();
    }

    // Record analytics event
    try {
      await db.query(`
        INSERT INTO analytics (org_id, event_type, event_data, nfc_tag_id, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        nfcTag.org_id,
        'nfc_click',
        JSON.stringify({
          uid,
          redirect_url: redirectUrl,
          query_params: Object.fromEntries(urlParams),
        }),
        nfcTag.id,
        req.ip,
        req.get('User-Agent'),
      ]);

      // Update click count
      await db.query(`
        UPDATE nfc_tags 
        SET click_count = click_count + 1, last_clicked = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [nfcTag.id]);
    } catch (analyticsError) {
      console.error('Analytics recording error:', analyticsError);
      // Don't fail the redirect if analytics fails
    }

    // Redirect to the URL
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('NFC redirect error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get NFC tags
router.get('/tags', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE n.org_id = $1';
    const values = [req.user!.orgId];
    let paramCount = 2;

    if (search) {
      whereClause += ` AND (
        n.uid ILIKE $${paramCount} OR 
        n.title ILIKE $${paramCount} OR 
        n.description ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    const tagsResult = await db.query(`
      SELECT n.id, n.uid, n.bizcode, n.redirect_url, n.title, n.description, n.is_active, 
             n.click_count, n.last_clicked, n.created_at, n.updated_at
      FROM nfc_tags n
      ${whereClause}
      ORDER BY n.created_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, Number(limit), offset]);

    const countResult = await db.query(`
      SELECT COUNT(*) as total
      FROM nfc_tags n
      ${whereClause}
    `, values.slice(0, -2));

    res.json({
      tags: tagsResult.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get NFC tags error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get NFC tag by ID
router.get('/tags/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const tagResult = await db.query(`
      SELECT n.id, n.uid, n.bizcode, n.redirect_url, n.title, n.description, n.is_active, 
             n.click_count, n.last_clicked, n.created_at, n.updated_at
      FROM nfc_tags n
      WHERE n.id = $1 AND n.org_id = $2
    `, [id, req.user!.orgId]);

    if (tagResult.rows.length === 0) {
      return res.status(404).json({ error: 'NFC tag not found' });
    }

    res.json({ tag: tagResult.rows[0] });
  } catch (error) {
    console.error('Get NFC tag error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Create NFC tag
router.post('/tags', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { uid, bizcode, redirectUrl, title, description } = req.body;

    if (!uid || !bizcode || !redirectUrl || !title) {
      return res.status(400).json({ error: 'UID, BizCode, redirect URL, and title are required' });
    }

    // Check if UID already exists
    const existingTag = await db.query('SELECT id FROM nfc_tags WHERE uid = $1', [uid]);
    if (existingTag.rows.length > 0) {
      return res.status(409).json({ error: 'NFC tag with this UID already exists' });
    }

    const tagResult = await db.query(`
      INSERT INTO nfc_tags (org_id, uid, bizcode, redirect_url, title, description)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, uid, bizcode, redirect_url, title, description, is_active, click_count, created_at, updated_at
    `, [req.user!.orgId, uid, bizcode, redirectUrl, title, description]);

    res.status(201).json({
      message: 'NFC tag created successfully',
      tag: tagResult.rows[0],
    });
  } catch (error) {
    console.error('Create NFC tag error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Update NFC tag
router.put('/tags/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { uid, bizcode, redirectUrl, title, description, isActive } = req.body;

    // Check if tag exists and belongs to organization
    const tagResult = await db.query(`
      SELECT id FROM nfc_tags WHERE id = $1 AND org_id = $2
    `, [id, req.user!.orgId]);

    if (tagResult.rows.length === 0) {
      return res.status(404).json({ error: 'NFC tag not found' });
    }

    const updateFields = [];
    const values = [];
    let paramCount = 1;

    if (uid !== undefined) {
      // Check if UID is already taken by another tag
      const existingByUid = await db.query(`
        SELECT id FROM nfc_tags WHERE uid = $1 AND id != $2
      `, [uid, id]);
      
      if (existingByUid.rows.length > 0) {
        return res.status(409).json({ error: 'UID is already taken by another tag' });
      }
      updateFields.push(`uid = $${paramCount++}`);
      values.push(uid);
    }

    if (bizcode !== undefined) {
      // Check if bizcode is already taken by another tag
      const existingByBizcode = await db.query(`
        SELECT id FROM nfc_tags WHERE bizcode = $1 AND id != $2
      `, [bizcode, id]);
      
      if (existingByBizcode.rows.length > 0) {
        return res.status(409).json({ error: 'BizCode is already taken by another tag' });
      }
      updateFields.push(`bizcode = $${paramCount++}`);
      values.push(bizcode);
    }

    if (redirectUrl !== undefined) {
      updateFields.push(`redirect_url = $${paramCount++}`);
      values.push(redirectUrl);
    }

    if (title !== undefined) {
      updateFields.push(`title = $${paramCount++}`);
      values.push(title);
    }

    if (description !== undefined) {
      updateFields.push(`description = $${paramCount++}`);
      values.push(description);
    }

    if (isActive !== undefined) {
      updateFields.push(`is_active = $${paramCount++}`);
      values.push(isActive);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE nfc_tags 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, uid, bizcode, redirect_url, title, description, is_active, click_count, last_clicked, created_at, updated_at
    `;

    const result = await db.query(query, values);

    res.json({ tag: result.rows[0] });
  } catch (error) {
    console.error('Update NFC tag error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete NFC tag
router.delete('/tags/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Check if tag exists and belongs to organization
    const tagResult = await db.query(`
      SELECT id FROM nfc_tags WHERE id = $1 AND org_id = $2
    `, [id, req.user!.orgId]);

    if (tagResult.rows.length === 0) {
      return res.status(404).json({ error: 'NFC tag not found' });
    }

    await db.query('DELETE FROM nfc_tags WHERE id = $1', [id]);

    res.json({ message: 'NFC tag deleted successfully' });
  } catch (error) {
    console.error('Delete NFC tag error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk import NFC tags
router.post('/tags/bulk-import', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { tags } = req.body;

    if (!Array.isArray(tags) || tags.length === 0) {
      return res.status(400).json({ error: 'Tags array is required' });
    }

    if (tags.length > 500) {
      return res.status(400).json({ error: 'Maximum 500 NFC tags allowed per import' });
    }

    const results = await db.transaction(async (client: any) => {
      const created = [];
      const errors = [];

      for (let i = 0; i < tags.length; i++) {
        const tag = tags[i];
        const { uid, bizcode, redirectUrl, title, description } = tag;

        try {
          if (!uid || !bizcode || !redirectUrl || !title) {
            errors.push({ index: i, error: 'UID, BizCode, redirect URL, and title are required' });
            continue;
          }

          // Check if UID already exists
          const existing = await client.query('SELECT id FROM nfc_tags WHERE uid = $1', [uid]);
          if (existing.rows.length > 0) {
            errors.push({ index: i, error: 'UID already exists' });
            continue;
          }

          const tagResult = await client.query(`
            INSERT INTO nfc_tags (org_id, uid, bizcode, redirect_url, title, description)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, uid, bizcode, redirect_url, title, description
          `, [req.user!.orgId, uid, bizcode, redirectUrl, title, description]);

          created.push({ index: i, tag: tagResult.rows[0] });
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
    console.error('Bulk import NFC tags error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
