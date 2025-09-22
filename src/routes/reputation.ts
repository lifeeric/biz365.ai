import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { ReputationService } from '../services/reputationService';
import { pool } from '../db/database';

const router = Router();

/**
 * Get real-time reputation data for a specific business
 * GET /api/reputation/:businessId
 */
router.get('/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.businessId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Check if organization has Google Business connected
    const googleBusinessCheck = await pool.query(`
      SELECT id FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);

    if (googleBusinessCheck.rows.length === 0) {
      return res.json({
        success: true,
        data: {
          connected: false,
          metrics: null
        }
      });
    }

    // Check if business has Google Business Profile connected
    const businessCheck = await pool.query(`
      SELECT id, google_business_profile_id FROM app.businesses 
      WHERE id = $1 AND organization_id = $2
    `, [businessId, organizationId]);

    if (businessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found or not authorized' });
    }

    const business = businessCheck.rows[0];
    
    if (!business.google_business_profile_id) {
      return res.json({
        success: true,
        data: {
          connected: false,
          metrics: null
        }
      });
    }

    const reputationData = await ReputationService.getReputationData(businessId, organizationId);

    res.json({
      success: true,
      data: {
        connected: true,
        metrics: reputationData
      }
    });

  } catch (error) {
    console.error('Error fetching reputation data:', error);
    res.status(500).json({ 
      error: 'Failed to fetch reputation data', 
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Sync real-time data from Google Business Profile
 * POST /api/reputation/:businessId/sync
 */
router.post('/:businessId/sync', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.businessId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const syncResult = await ReputationService.syncFromGoogleBusiness(businessId, organizationId);

    res.json({
      success: true,
      message: `Successfully synced ${syncResult.syncedCount} reviews. ${syncResult.errorCount} errors.`,
      syncedCount: syncResult.syncedCount,
      errorCount: syncResult.errorCount,
      reputationData: syncResult.reputationData
    });

  } catch (error) {
    console.error('Error syncing reputation data:', error);
    res.status(500).json({ 
      error: 'Failed to sync reputation data', 
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get real-time reputation summary for all businesses in organization
 * GET /api/reputation/summary
 */
router.get('/summary', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const summary = await ReputationService.getOrganizationReputationSummary(organizationId);

    res.json({
      success: true,
      data: summary
    });

  } catch (error) {
    console.error('Error fetching reputation summary:', error);
    res.status(500).json({ 
      error: 'Failed to fetch reputation summary', 
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * Get real-time dashboard KPIs
 * GET /api/reputation/dashboard-kpis
 */
router.get('/dashboard-kpis', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Check if organization has Google Business connected
    const googleBusinessCheck = await pool.query(`
      SELECT id FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);

    if (googleBusinessCheck.rows.length === 0) {
      return res.json({
        success: true,
        data: {
          connected: false,
          kpis: null
        }
      });
    }

    // Get real-time KPIs from connected businesses
    const kpiResult = await pool.query(`
      SELECT
        COUNT(DISTINCT b.id) AS total_businesses,
        COUNT(r.id) AS total_reviews,
        COALESCE(AVG(r.rating), 0)::NUMERIC(3,2) AS average_rating,
        COUNT(r.id) FILTER (WHERE r.sentiment = 'positive') AS positive_reviews,
        COUNT(r.id) FILTER (WHERE r.created_at >= NOW() - INTERVAL '30 days') AS recent_reviews,
        COUNT(r.id) FILTER (WHERE r.created_at >= NOW() - INTERVAL '7 days') AS weekly_reviews,
        COUNT(r.id) FILTER (WHERE r.rating >= 4) AS high_rating_reviews,
        COUNT(r.id) FILTER (WHERE r.business_response IS NOT NULL) AS responded_reviews,
        COUNT(DISTINCT b.id) FILTER (WHERE b.google_business_profile_id IS NOT NULL) AS connected_businesses
      FROM app.organizations o
      LEFT JOIN app.businesses b ON o.id = b.organization_id
      LEFT JOIN app.reviews r ON b.id = r.establishment_id
      WHERE o.id = $1
    `, [organizationId]);

    const kpis = kpiResult.rows[0] || {};

    // Add calculated metrics
    const responseRate = kpis.total_reviews > 0 
      ? Math.round((kpis.responded_reviews / kpis.total_reviews) * 100) 
      : 0;

    const realTimeKpis = {
      total_businesses: parseInt(kpis.total_businesses) || 0,
      total_reviews: parseInt(kpis.total_reviews) || 0,
      average_rating: parseFloat(kpis.average_rating) || 0,
      positive_reviews: parseInt(kpis.positive_reviews) || 0,
      recent_reviews: parseInt(kpis.recent_reviews) || 0,
      weekly_reviews: parseInt(kpis.weekly_reviews) || 0,
      high_rating_reviews: parseInt(kpis.high_rating_reviews) || 0,
      responded_reviews: parseInt(kpis.responded_reviews) || 0,
      response_rate: responseRate,
      connected_businesses: parseInt(kpis.connected_businesses) || 0,
      pos_integrations: 0, // Placeholder for POS integrations
      last_updated: new Date().toISOString()
    };

    res.json({
      success: true,
      data: {
        connected: true,
        kpis: realTimeKpis
      }
    });

  } catch (error) {
    console.error('Error fetching dashboard KPIs:', error);
    res.status(500).json({ 
      error: 'Failed to fetch dashboard KPIs', 
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;
