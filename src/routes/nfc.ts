import { Router } from 'express';
import { query } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

// GET /nfc/tags - Get all NFC tags for the authenticated user
router.get('/tags', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    // For now, return demo data since we don't have NFC tables yet
    const demoTags = [
      {
        id: '1',
        name: 'Restaurant Menu',
        description: 'Main menu for our restaurant',
        redirect_url: 'https://biz365.ai/menu',
        nfc_code: 'BIZ001',
        qr_code: 'https://biz365.ai/q/BIZ001',
        is_active: true,
        total_scans: 45,
        unique_scans: 32,
        created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        last_scan: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: '2',
        name: 'Contact Info',
        description: 'Business contact and location details',
        redirect_url: 'https://biz365.ai/contact',
        nfc_code: 'BIZ002',
        qr_code: 'https://biz365.ai/q/BIZ002',
        is_active: true,
        total_scans: 23,
        unique_scans: 18,
        created_at: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
        last_scan: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        id: '3',
        name: 'Promotions',
        description: 'Current offers and promotions',
        redirect_url: 'https://biz365.ai/promotions',
        nfc_code: 'BIZ003',
        qr_code: 'https://biz365.ai/q/BIZ003',
        is_active: false,
        total_scans: 8,
        unique_scans: 6,
        created_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        last_scan: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
      }
    ];

    res.json({ ok: true, data: demoTags });
  } catch (error: any) {
    console.error('Error fetching NFC tags:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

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

// GET /nfc/stats - Get NFC statistics
router.get('/stats', async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    // For now, return demo stats
    const stats = {
      totalTags: 3,
      activeTags: 2,
      totalScans: 76,
      uniqueScans: 56
    };

    res.json({ ok: true, data: stats });
  } catch (error: any) {
    console.error('Error fetching NFC stats:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

export default router;