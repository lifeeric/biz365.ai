import { Router } from 'express';
import { pool } from '../db/pg';
import { cacheService } from '../services/cache';

export const router = Router();

// Canonical NFC resolver: /r/:uid
router.get('/r/:uid', async (req, res) => {
  const { uid } = req.params;
  
  try {
    // Try to get NFC tag from cache first
    let tag = await cacheService.getCachedNfcTagByUid(uid);
    
    if (!tag) {
      // Get from database
      const { rows } = await pool.query(`
        SELECT id, target_url, title, description 
        FROM app.nfc_tags 
        WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
      `, [uid]);
      
      if (!rows.length) return res.status(404).send('Invalid tag');
      tag = rows[0];
      
      // Cache for 30 minutes
      await cacheService.cacheNfcTagByUid(uid, tag, 1800);
    }
    
    const url = tag.target_url;
    if (!url) return res.status(404).send('Tag not configured');

    // Record scan (async, don't wait)
    pool.query(
      `INSERT INTO app.nfc_scans(nfc_tag_id, resolved_url, client_ip, user_agent, scan_timestamp)
       VALUES ($1,$2,$3,$4, NOW())`,
      [tag.id, url, req.ip, req.headers['user-agent'] ?? null]
    ).catch(err => console.error('Scan recording error:', err));

    return res.redirect(302, url);
  } catch (error) {
    console.error('NFC redirect error:', error);
    return res.status(500).send('Internal server error');
  }
});

// Alternative NFC resolver: /q/:uid (for compatibility)
router.get('/q/:uid', async (req, res) => {
  const { uid } = req.params;
  
  try {
    // Try to get NFC tag from cache first
    let tag = await cacheService.getCachedNfcTagByUid(uid);
    
    if (!tag) {
      // Get from database
      const { rows } = await pool.query(`
        SELECT id, target_url, title, description 
        FROM app.nfc_tags 
        WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
      `, [uid]);
      
      if (!rows.length) return res.status(404).send('NFC tag not found');
      tag = rows[0];
      
      // Cache for 30 minutes
      await cacheService.cacheNfcTagByUid(uid, tag, 1800);
    }
    
    const url = tag.target_url;
    if (!url) return res.status(404).send('Tag not configured');

    // Record scan (async, don't wait)
    pool.query(
      `INSERT INTO app.nfc_scans(nfc_tag_id, resolved_url, client_ip, user_agent, scan_timestamp)
       VALUES ($1,$2,$3,$4, NOW())`,
      [tag.id, url, req.ip, req.headers['user-agent'] ?? null]
    ).catch(err => console.error('Scan recording error:', err));

    return res.redirect(302, url);
  } catch (error) {
    console.error('NFC redirect error:', error);
    return res.status(500).send('Internal server error');
  }
});
