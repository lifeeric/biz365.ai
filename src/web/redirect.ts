import { Router } from 'express';
import { pool } from '../db/pg';

export const router = Router();

// Canonical NFC resolver: /r/:uid
router.get('/r/:uid', async (req, res) => {
  const { uid } = req.params;
  const { rows } = await pool.query(`select id, active_target_url, source_target_url from app.nfc_tags where uid=$1 and deleted_at is null`, [uid]);
  if (!rows.length) return res.status(404).send('Invalid tag');
  const tag = rows[0];
  const url = tag.active_target_url ?? tag.source_target_url;
  if (!url) return res.status(404).send('Tag not configured');

  await pool.query(
    `insert into app.nfc_scans(nfc_tag_id, resolved_url, client_ip, user_agent, scan_timestamp)
     values ($1,$2,$3,$4, NOW())`,
    [tag.id, url, req.ip, req.headers['user-agent'] ?? null]
  );
  return res.redirect(302, url);
});
