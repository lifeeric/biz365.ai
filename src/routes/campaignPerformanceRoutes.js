const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');

/**
 * Campaign Performance Routes
 * Instruction 21: View Performance (Campaign Analytics Module)
 */

/**
 * GET /api/campaigns/performance
 * Get campaign performance data with analytics
 */
router.get('/performance', authenticateToken, async (req, res) => {
    try {
        const { pool } = require('../config/database');
        const userId = req.user.id;

        // Get all campaigns (excluding drafts) with performance data
        const campaignsQuery = `
            SELECT 
                c.id,
                c.campaign_id,
                c.campaign_name,
                c.campaign_title,
                c.reward_type,
                c.channel,
                c.status,
                c.start_date,
                c.end_date,
                c.created_at,
                c.updated_at,
                
                -- Performance metrics
                COALESCE(cp.revenue_generated, 0) as revenue_generated,
                COALESCE(cp.campaign_reach, 0) as campaign_reach,
                COALESCE(cp.visits, 0) as visits,
                COALESCE(cp.clicks, 0) as clicks,
                COALESCE(cp.claims, 0) as claims,
                COALESCE(cp.interactions, 0) as interactions,
                
                -- Calculate visit rate
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.visits::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as visit_rate,
                
                -- Calculate click rate
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.clicks::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as click_rate,
                
                -- Calculate claim rate
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.claims::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as claim_rate,
                
                -- Duration calculation
                CASE 
                    WHEN c.status IN ('live', 'scheduled') 
                    THEN EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - c.start_date)) / 3600
                    WHEN c.end_date IS NOT NULL 
                    THEN EXTRACT(EPOCH FROM (c.end_date - c.start_date)) / 3600
                    ELSE NULL
                END as duration_hours,
                
                -- Time remaining for ongoing campaigns
                CASE 
                    WHEN c.status IN ('live', 'scheduled') AND c.end_date IS NOT NULL
                    THEN EXTRACT(EPOCH FROM (c.end_date - CURRENT_TIMESTAMP)) / 3600
                    ELSE NULL
                END as time_remaining_hours,
                
                -- Campaign link for preview
                c.campaign_link,
                
                -- Target audience info
                c.target_audience,
                
                -- Reward configuration
                c.reward_config
                
            FROM campaigns c
            LEFT JOIN campaign_performance cp ON c.id = cp.campaign_id
            WHERE c.user_id = $1 
            AND c.status NOT IN ('draft', 'incomplete')
            ORDER BY c.created_at DESC
        `;

        const result = await pool.query(campaignsQuery, [userId]);

        // Calculate aggregate metrics
        const campaigns = result.rows;
        const metrics = {
            totalRevenue: campaigns.reduce((sum, c) => sum + parseFloat(c.revenue_generated || 0), 0),
            totalReach: campaigns.reduce((sum, c) => sum + parseInt(c.campaign_reach || 0), 0),
            totalVisits: campaigns.reduce((sum, c) => sum + parseInt(c.visits || 0), 0),
            totalClicks: campaigns.reduce((sum, c) => sum + parseInt(c.clicks || 0), 0),
            totalClaims: campaigns.reduce((sum, c) => sum + parseInt(c.claims || 0), 0),
            totalInteractions: campaigns.reduce((sum, c) => sum + parseInt(c.interactions || 0), 0),
            totalCampaigns: campaigns.length,
            ongoingCampaigns: campaigns.filter(c => c.status === 'live' || c.status === 'scheduled').length,
            completedCampaigns: campaigns.filter(c => c.status === 'completed' || c.status === 'published').length,
            averageVisitRate: 0,
            averageClickRate: 0,
            averageClaimRate: 0
        };

        // Calculate average rates
        if (metrics.totalReach > 0) {
            metrics.averageVisitRate = (metrics.totalVisits / metrics.totalReach) * 100;
            metrics.averageClickRate = (metrics.totalClicks / metrics.totalReach) * 100;
            metrics.averageClaimRate = (metrics.totalClaims / metrics.totalReach) * 100;
        }

        res.json({
            success: true,
            data: {
                campaigns: campaigns,
                metrics: metrics,
                summary: {
                    totalCampaigns: metrics.totalCampaigns,
                    ongoingCampaigns: metrics.ongoingCampaigns,
                    completedCampaigns: metrics.completedCampaigns,
                    totalRevenue: metrics.totalRevenue,
                    totalReach: metrics.totalReach,
                    averageVisitRate: metrics.averageVisitRate.toFixed(2)
                }
            },
            message: 'Campaign performance data retrieved successfully'
        });

    } catch (error) {
        console.error('Error fetching campaign performance:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch campaign performance data'
        });
    }
});

/**
 * GET /api/campaigns/performance/:campaignId
 * Get detailed performance data for a specific campaign
 */
router.get('/performance/:campaignId', authenticateToken, async (req, res) => {
    try {
        const { pool } = require('../config/database');
        const userId = req.user.id;
        const { campaignId } = req.params;

        const campaignQuery = `
            SELECT 
                c.*,
                cp.*,
                -- Detailed performance metrics
                COALESCE(cp.revenue_generated, 0) as revenue_generated,
                COALESCE(cp.campaign_reach, 0) as campaign_reach,
                COALESCE(cp.visits, 0) as visits,
                COALESCE(cp.clicks, 0) as clicks,
                COALESCE(cp.claims, 0) as claims,
                COALESCE(cp.interactions, 0) as interactions,
                
                -- Calculate rates
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.visits::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as visit_rate,
                
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.clicks::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as click_rate,
                
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.claims::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as claim_rate
                
            FROM campaigns c
            LEFT JOIN campaign_performance cp ON c.id = cp.campaign_id
            WHERE c.user_id = $1 
            AND c.campaign_id = $2
            AND c.status NOT IN ('draft', 'incomplete')
        `;

        const result = await pool.query(campaignQuery, [userId, campaignId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Campaign not found or access denied'
            });
        }

        const campaign = result.rows[0];

        // Get performance history if available
        const historyQuery = `
            SELECT 
                DATE(created_at) as date,
                COUNT(*) as daily_visits,
                SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) as daily_clicks,
                SUM(CASE WHEN event_type = 'claim' THEN 1 ELSE 0 END) as daily_claims
            FROM campaign_performance 
            WHERE campaign_id = $1
            GROUP BY DATE(created_at)
            ORDER BY DATE(created_at) DESC
            LIMIT 30
        `;

        const historyResult = await pool.query(historyQuery, [campaign.id]);

        res.json({
            success: true,
            data: {
                campaign: campaign,
                performanceHistory: historyResult.rows,
                metrics: {
                    revenueGenerated: campaign.revenue_generated,
                    campaignReach: campaign.campaign_reach,
                    visits: campaign.visits,
                    clicks: campaign.clicks,
                    claims: campaign.claims,
                    interactions: campaign.interactions,
                    visitRate: campaign.visit_rate,
                    clickRate: campaign.click_rate,
                    claimRate: campaign.claim_rate
                }
            },
            message: 'Campaign performance details retrieved successfully'
        });

    } catch (error) {
        console.error('Error fetching campaign performance details:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch campaign performance details'
        });
    }
});

/**
 * POST /api/campaigns/performance/export
 * Export campaign performance data as CSV
 */
router.post('/performance/export', authenticateToken, async (req, res) => {
    try {
        const { pool } = require('../config/database');
        const userId = req.user.id;
        const { filters = {} } = req.body;

        let whereClause = 'WHERE c.user_id = $1 AND c.status NOT IN (\'draft\', \'incomplete\')';
        let queryParams = [userId];
        let paramIndex = 2;

        // Apply filters
        if (filters.dateFrom) {
            whereClause += ` AND c.created_at >= $${paramIndex}`;
            queryParams.push(filters.dateFrom);
            paramIndex++;
        }

        if (filters.dateTo) {
            whereClause += ` AND c.created_at <= $${paramIndex}`;
            queryParams.push(filters.dateTo);
            paramIndex++;
        }

        if (filters.platform) {
            whereClause += ` AND c.channel = $${paramIndex}`;
            queryParams.push(filters.platform);
            paramIndex++;
        }

        if (filters.campaignType) {
            whereClause += ` AND c.reward_type = $${paramIndex}`;
            queryParams.push(filters.campaignType);
            paramIndex++;
        }

        const exportQuery = `
            SELECT 
                c.campaign_id,
                c.campaign_name,
                c.campaign_title,
                c.reward_type,
                c.channel,
                c.status,
                c.start_date,
                c.end_date,
                c.created_at,
                COALESCE(cp.revenue_generated, 0) as revenue_generated,
                COALESCE(cp.campaign_reach, 0) as campaign_reach,
                COALESCE(cp.visits, 0) as visits,
                COALESCE(cp.clicks, 0) as clicks,
                COALESCE(cp.claims, 0) as claims,
                CASE 
                    WHEN cp.campaign_reach > 0 
                    THEN ROUND((cp.visits::DECIMAL / cp.campaign_reach) * 100, 2)
                    ELSE 0 
                END as visit_rate
            FROM campaigns c
            LEFT JOIN campaign_performance cp ON c.id = cp.campaign_id
            ${whereClause}
            ORDER BY c.created_at DESC
        `;

        const result = await pool.query(exportQuery, queryParams);

        res.json({
            success: true,
            data: {
                campaigns: result.rows,
                totalRecords: result.rows.length,
                exportTimestamp: new Date().toISOString()
            },
            message: 'Campaign performance data exported successfully'
        });

    } catch (error) {
        console.error('Error exporting campaign performance:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to export campaign performance data'
        });
    }
});

/**
 * GET /api/campaigns/performance/summary
 * Get performance summary for dashboard widgets
 */
router.get('/performance/summary', authenticateToken, async (req, res) => {
    try {
        const { pool } = require('../config/database');
        const userId = req.user.id;

        const summaryQuery = `
            SELECT 
                COUNT(*) as total_campaigns,
                COUNT(CASE WHEN status IN ('live', 'scheduled') THEN 1 END) as ongoing_campaigns,
                COUNT(CASE WHEN status IN ('completed', 'published') THEN 1 END) as completed_campaigns,
                SUM(COALESCE(cp.revenue_generated, 0)) as total_revenue,
                SUM(COALESCE(cp.campaign_reach, 0)) as total_reach,
                SUM(COALESCE(cp.visits, 0)) as total_visits,
                SUM(COALESCE(cp.clicks, 0)) as total_clicks,
                SUM(COALESCE(cp.claims, 0)) as total_claims
            FROM campaigns c
            LEFT JOIN campaign_performance cp ON c.id = cp.campaign_id
            WHERE c.user_id = $1 
            AND c.status NOT IN ('draft', 'incomplete')
        `;

        const result = await pool.query(summaryQuery, [userId]);
        const summary = result.rows[0];

        // Calculate rates
        const totalReach = parseInt(summary.total_reach || 0);
        const averageVisitRate = totalReach > 0 ? (parseInt(summary.total_visits || 0) / totalReach) * 100 : 0;
        const averageClickRate = totalReach > 0 ? (parseInt(summary.total_clicks || 0) / totalReach) * 100 : 0;
        const averageClaimRate = totalReach > 0 ? (parseInt(summary.total_claims || 0) / totalReach) * 100 : 0;

        res.json({
            success: true,
            data: {
                totalCampaigns: parseInt(summary.total_campaigns || 0),
                ongoingCampaigns: parseInt(summary.ongoing_campaigns || 0),
                completedCampaigns: parseInt(summary.completed_campaigns || 0),
                totalRevenue: parseFloat(summary.total_revenue || 0),
                totalReach: totalReach,
                totalVisits: parseInt(summary.total_visits || 0),
                totalClicks: parseInt(summary.total_clicks || 0),
                totalClaims: parseInt(summary.total_claims || 0),
                averageVisitRate: parseFloat(averageVisitRate.toFixed(2)),
                averageClickRate: parseFloat(averageClickRate.toFixed(2)),
                averageClaimRate: parseFloat(averageClaimRate.toFixed(2))
            },
            message: 'Performance summary retrieved successfully'
        });

    } catch (error) {
        console.error('Error fetching performance summary:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch performance summary'
        });
    }
});

module.exports = router;
