import { Router, Request, Response } from 'express';
import { pool } from '../db/pg';
import MagicQrService from '../services/magicQrService';
import WhatsAppChatService from '../services/whatsappChatService';
import MembershipService from '../services/membershipService';

const router = Router();

// Middleware to verify organization access
const verifyOrganization = async (req: Request, res: Response, next: any) => {
  const organizationId = req.params.organizationId;
  const userId = (req as any).user?.id;

  if (!organizationId || !userId) {
    return res.status(400).json({ error: 'Organization ID and user ID required' });
  }

  try {
    const result = await pool.query(
      'SELECT id FROM app.users WHERE id = $1 AND organization_id = $2',
      [userId, organizationId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to organization' });
    }

    next();
  } catch (error) {
    console.error('Organization verification error:', error);
    res.status(500).json({ error: 'Failed to verify organization access' });
  }
};

// =============================================
// INTEGRATED DASHBOARD ENDPOINTS
// =============================================

/**
 * Get integrated dashboard data
 * Combines Magic QR, WhatsApp Chat, and Membership analytics
 */
router.get('/dashboard/:organizationId', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;

    // Get all integrated analytics
    const [qrAnalytics, whatsappAnalytics, membershipAnalytics, campaignPerformance] = await Promise.all([
      MagicQrService.getAnalytics(organizationId),
      WhatsAppChatService.getAnalytics(organizationId),
      MembershipService.getMembershipAnalyticsWithCampaigns(organizationId),
      getCampaignPerformance(organizationId)
    ]);

    // Calculate cross-platform metrics
    const totalCampaigns = campaignPerformance.total_campaigns || 0;
    const activeCampaigns = campaignPerformance.active_campaigns || 0;
    const totalConversions = (qrAnalytics.total_conversions || 0) + 
                           (membershipAnalytics.campaign_conversions || 0);

    res.json({
      overview: {
        totalCampaigns,
        activeCampaigns,
        totalConversions,
        crossPlatformEngagement: {
          qrScans: qrAnalytics.total_scans || 0,
          whatsappMessages: whatsappAnalytics.total_messages || 0,
          membershipRedemptions: membershipAnalytics.total_redemptions || 0
        }
      },
      magicQr: qrAnalytics,
      whatsappChat: whatsappAnalytics,
      membership: membershipAnalytics,
      campaignPerformance: campaignPerformance
    });
  } catch (error) {
    console.error('Integrated dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch integrated dashboard data' });
  }
});

// =============================================
// MAGIC QR + CAMPAIGN INTEGRATION
// =============================================

/**
 * Get QR codes with campaign integration
 */
router.get('/qr-codes/:organizationId/with-campaigns', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    const qrCodes = await MagicQrService.getQRCodesWithCampaigns(organizationId);
    res.json(qrCodes);
  } catch (error) {
    console.error('QR codes with campaigns error:', error);
    res.status(500).json({ error: 'Failed to fetch QR codes with campaigns' });
  }
});

/**
 * Link QR code to campaign
 */
router.post('/qr-codes/:qrCodeId/link-campaign', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { qrCodeId } = req.params;
    const { campaignId, organizationId } = req.body;

    const result = await MagicQrService.linkToCampaign(qrCodeId, campaignId, organizationId);
    res.json(result);
  } catch (error) {
    console.error('Link QR to campaign error:', error);
    res.status(500).json({ error: 'Failed to link QR code to campaign' });
  }
});

/**
 * Track QR scan with campaign performance
 */
router.post('/qr-codes/:qrCodeId/track-scan', async (req: Request, res: Response) => {
  try {
    const { qrCodeId } = req.params;
    const { 
      sessionId, 
      deviceInfo, 
      location, 
      campaignId,
      organizationId,
      trackCampaignPerformance = true
    } = req.body;

    // Record the scan
    const scanData = {
      organizationId,
      qrCodeId,
      sessionId,
      deviceInfo,
      location
    };
    
    const scanResult = await MagicQrService.recordScan(scanData as any);

    // Track campaign performance if enabled
    if (trackCampaignPerformance && campaignId) {
      await trackQRScanCampaignPerformance(campaignId, organizationId, qrCodeId);
    }

    res.json({
      scan: scanResult,
      campaignTracked: trackCampaignPerformance && !!campaignId
    });
  } catch (error) {
    console.error('Track QR scan error:', error);
    res.status(500).json({ error: 'Failed to track QR scan' });
  }
});

// =============================================
// WHATSAPP + CAMPAIGN INTEGRATION
// =============================================

/**
 * Get WhatsApp templates with campaign integration
 */
router.get('/whatsapp/templates/:organizationId/with-campaigns', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    const templates = await WhatsAppChatService.getTemplatesWithCampaigns(organizationId);
    res.json(templates);
  } catch (error) {
    console.error('WhatsApp templates with campaigns error:', error);
    res.status(500).json({ error: 'Failed to fetch WhatsApp templates with campaigns' });
  }
});

/**
 * Send WhatsApp message using campaign template
 */
router.post('/whatsapp/send-campaign-message', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const {
      organizationId,
      threadId,
      templateId,
      campaignId,
      variables = {},
      trackCampaignPerformance = true
    } = req.body;

    // TODO: Implement sendTemplateMessage in WhatsAppChatService
    // const messageResult = await WhatsAppChatService.sendTemplateMessage(threadId, {
    //   templateId,
    //   variables,
    //   organizationId
    // });

    // Track campaign performance if enabled
    if (trackCampaignPerformance && campaignId) {
      await trackWhatsAppCampaignPerformance(campaignId, organizationId, templateId);
    }

    res.json({
      message: { success: true, note: 'Template message feature coming soon' },
      campaignTracked: trackCampaignPerformance && !!campaignId
    });
  } catch (error) {
    console.error('Send WhatsApp campaign message error:', error);
    res.status(500).json({ error: 'Failed to send WhatsApp campaign message' });
  }
});

// =============================================
// MEMBERSHIP + CAMPAIGN INTEGRATION
// =============================================

/**
 * Create membership plan with campaign integration
 */
router.post('/membership/plans/with-campaign', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const planData = req.body;
    const result = await MembershipService.createPlanWithCampaign(planData);
    res.json(result);
  } catch (error) {
    console.error('Create membership plan with campaign error:', error);
    res.status(500).json({ error: 'Failed to create membership plan with campaign' });
  }
});

/**
 * Redeem membership benefit with campaign tracking
 */
router.post('/membership/:membershipId/redeem', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { membershipId } = req.params;
    const { organizationId, ...benefitData } = req.body;

    const result = await MembershipService.redeemBenefit(membershipId, organizationId, benefitData);
    res.json(result);
  } catch (error) {
    console.error('Redeem membership benefit error:', error);
    res.status(500).json({ error: 'Failed to redeem membership benefit' });
  }
});

// =============================================
// CROSS-PLATFORM ANALYTICS
// =============================================

/**
 * Get cross-platform campaign performance
 */
router.get('/analytics/:organizationId/cross-platform', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    const { dateRange } = req.query;

    const analytics = await getCrossPlatformAnalytics(organizationId, dateRange as string);
    res.json(analytics);
  } catch (error) {
    console.error('Cross-platform analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch cross-platform analytics' });
  }
});

/**
 * Get customer journey across platforms
 */
router.get('/analytics/:organizationId/customer-journey/:customerId', verifyOrganization, async (req: Request, res: Response) => {
  try {
    const { organizationId, customerId } = req.params;
    const journey = await getCustomerJourney(organizationId, customerId);
    res.json(journey);
  } catch (error) {
    console.error('Customer journey analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch customer journey' });
  }
});

// =============================================
// HELPER FUNCTIONS
// =============================================

async function getCampaignPerformance(organizationId: string): Promise<any> {
  const query = `
    SELECT 
      COUNT(DISTINCT c.id) as total_campaigns,
      COUNT(DISTINCT CASE WHEN c.status = 'active' THEN c.id END) as active_campaigns,
      COUNT(DISTINCT cp.campaign_id) as campaigns_with_performance,
      COALESCE(SUM(cp.sent_count), 0) as total_sent,
      COALESCE(SUM(cp.delivered_count), 0) as total_delivered,
      COALESCE(SUM(cp.opened_count), 0) as total_opened,
      COALESCE(SUM(cp.clicked_count), 0) as total_clicked,
      COALESCE(SUM(cp.converted_count), 0) as total_converted,
      ROUND(
        CASE 
          WHEN SUM(cp.sent_count) > 0 
          THEN (SUM(cp.converted_count)::DECIMAL / SUM(cp.sent_count)) * 100
          ELSE 0 
        END, 2
      ) as overall_conversion_rate
    FROM app.campaigns c
    LEFT JOIN app.campaign_performance cp ON c.id = cp.campaign_id
    WHERE c.organization_id = $1
  `;

  const result = await pool.query(query, [organizationId]);
  return result.rows[0];
}

async function trackQRScanCampaignPerformance(campaignId: string, organizationId: string, qrCodeId: string): Promise<void> {
  const query = `
    INSERT INTO app.campaign_analytics (
      campaign_id, event_type, event_data, organization_id
    ) VALUES ($1, $2, $3, $4)
  `;

  await pool.query(query, [
    campaignId,
    'qr_scan',
    JSON.stringify({
      qrCodeId,
      timestamp: new Date(),
      type: 'qr_code_scan'
    }),
    organizationId
  ]);
}

async function trackWhatsAppCampaignPerformance(campaignId: string, organizationId: string, templateId: string): Promise<void> {
  const query = `
    INSERT INTO app.campaign_analytics (
      campaign_id, event_type, event_data, organization_id
    ) VALUES ($1, $2, $3, $4)
  `;

  await pool.query(query, [
    campaignId,
    'whatsapp_message_sent',
    JSON.stringify({
      templateId,
      timestamp: new Date(),
      type: 'whatsapp_template_message'
    }),
    organizationId
  ]);
}

async function getCrossPlatformAnalytics(organizationId: string, dateRange?: string): Promise<any> {
  const query = `
    SELECT 
      -- QR Code Analytics
      COUNT(DISTINCT qc.id) as total_qr_codes,
      COUNT(DISTINCT qs.id) as total_qr_scans,
      COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END) as qr_conversions,
      
      -- WhatsApp Analytics
      COUNT(DISTINCT wt.id) as total_whatsapp_templates,
      COUNT(DISTINCT cm.id) as total_whatsapp_messages,
      COUNT(DISTINCT ct.id) as whatsapp_threads,
      
      -- Membership Analytics
      COUNT(DISTINCT mp.id) as total_membership_plans,
      COUNT(DISTINCT m.id) as total_memberships,
      COUNT(DISTINCT mr.id) as total_membership_redemptions,
      
      -- Campaign Integration
      COUNT(DISTINCT CASE WHEN qc.settings->'campaignIntegration'->>'enabled' = 'true' THEN qc.id END) as qr_codes_with_campaigns,
      COUNT(DISTINCT CASE WHEN ct.whatsapp_content IS NOT NULL THEN ct.id END) as whatsapp_templates_with_campaigns,
      COUNT(DISTINCT CASE WHEN mr.id IS NOT NULL AND ca.event_type = 'membership_redemption' THEN ca.campaign_id END) as campaigns_with_membership_tracking,
      
      -- Cross-platform engagement
      COUNT(DISTINCT CASE 
        WHEN qs.customer_id IS NOT NULL AND m.customer_id = qs.customer_id 
        THEN qs.customer_id 
      END) as customers_using_multiple_platforms
      
    FROM app.qr_codes qc
    LEFT JOIN app.qr_scans qs ON qc.id = qs.qr_code_id
    LEFT JOIN app.whatsapp_templates wt ON wt.whatsapp_account_id IN (
      SELECT id FROM app.whatsapp_accounts WHERE organization_id = $1
    )
    LEFT JOIN app.chat_messages cm ON cm.template_id = wt.id
    LEFT JOIN app.chat_threads ct ON ct.id = cm.thread_id
    LEFT JOIN app.membership_plans mp ON mp.organization_id = $1
    LEFT JOIN app.memberships m ON m.plan_id = mp.id
    LEFT JOIN app.membership_redemptions mr ON mr.membership_id = m.id
    LEFT JOIN app.campaign_analytics ca ON ca.organization_id = $1
    WHERE qc.organization_id = $1
  `;

  const result = await pool.query(query, [organizationId]);
  return result.rows[0];
}

async function getCustomerJourney(organizationId: string, customerId: string): Promise<any> {
  const query = `
    SELECT 
      'qr_scan' as platform,
      qs.scanned_at as timestamp,
      qc.name as activity_name,
      qc.target_url as target,
      qs.converted as converted,
      NULL as template_name
    FROM app.qr_scans qs
    JOIN app.qr_codes qc ON qs.qr_code_id = qc.id
    WHERE qs.customer_id = $2 AND qc.organization_id = $1
    
    UNION ALL
    
    SELECT 
      'whatsapp' as platform,
      cm.created_at as timestamp,
      'WhatsApp Message' as activity_name,
      ct.phone_number as target,
      NULL as converted,
      wt.template_name
    FROM app.chat_messages cm
    JOIN app.chat_threads ct ON cm.thread_id = ct.id
    LEFT JOIN app.whatsapp_templates wt ON cm.template_id = wt.id
    WHERE ct.customer_id = $2 AND ct.organization_id = $1
    
    UNION ALL
    
    SELECT 
      'membership' as platform,
      mr.redeemed_at as timestamp,
      mr.benefit_description as activity_name,
      mr.location as target,
      TRUE as converted,
      NULL as template_name
    FROM app.membership_redemptions mr
    JOIN app.memberships m ON mr.membership_id = m.id
    JOIN app.membership_plans mp ON m.plan_id = mp.id
    WHERE m.customer_id = $2 AND mp.organization_id = $1
    
    ORDER BY timestamp DESC
  `;

  const result = await pool.query(query, [organizationId, customerId]);
  return result.rows;
}

export default router;
