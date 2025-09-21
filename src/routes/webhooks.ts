import { Router, Request, Response } from 'express';
import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';

const router = Router();

/**
 * Google Business Profile webhook handler
 * POST /webhooks/google/gbp/:organizationId
 */
router.post('/google/gbp/:organizationId', async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    const webhookData = req.body;

    console.log(`🔔 Received Google Business webhook for organization ${organizationId}:`, webhookData);

    // Verify webhook authenticity if needed
    // This would typically involve verifying the JWT token from Google
    
    // Store webhook event in database
    await pool.query(`
      INSERT INTO app.webhook_events (
        organization_id, 
        event_type, 
        event_data, 
        received_at
      ) VALUES ($1, $2, $3, NOW())
    `, [
      organizationId,
      webhookData.eventType || 'unknown',
      JSON.stringify(webhookData),
    ]);

    // Process different event types
    switch (webhookData.eventType) {
      case 'REVIEW_CREATED':
        await handleReviewCreated(organizationId, webhookData);
        break;
      case 'REVIEW_UPDATED':
        await handleReviewUpdated(organizationId, webhookData);
        break;
      case 'REVIEW_REPLIED':
        await handleReviewReplied(organizationId, webhookData);
        break;
      case 'BUSINESS_INFO_UPDATED':
        await handleBusinessInfoUpdated(organizationId, webhookData);
        break;
      default:
        console.log(`Unhandled webhook event type: ${webhookData.eventType}`);
    }

    res.status(200).json({ success: true, message: 'Webhook processed successfully' });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ error: 'Failed to process webhook' });
  }
});

/**
 * Handle new review created event
 */
async function handleReviewCreated(organizationId: string, webhookData: any) {
  console.log(`📝 New review created for organization ${organizationId}`);
  
  // You can trigger real-time updates here
  // For example, send WebSocket notification to frontend
  // or update cached data
  
  // Log the event
  await pool.query(`
    INSERT INTO app.business_events (
      organization_id,
      event_type,
      event_data,
      created_at
    ) VALUES ($1, $2, $3, NOW())
  `, [organizationId, 'REVIEW_CREATED', JSON.stringify(webhookData)]);
}

/**
 * Handle review updated event
 */
async function handleReviewUpdated(organizationId: string, webhookData: any) {
  console.log(`✏️ Review updated for organization ${organizationId}`);
  
  await pool.query(`
    INSERT INTO app.business_events (
      organization_id,
      event_type,
      event_data,
      created_at
    ) VALUES ($1, $2, $3, NOW())
  `, [organizationId, 'REVIEW_UPDATED', JSON.stringify(webhookData)]);
}

/**
 * Handle review replied event
 */
async function handleReviewReplied(organizationId: string, webhookData: any) {
  console.log(`💬 Review replied for organization ${organizationId}`);
  
  await pool.query(`
    INSERT INTO app.business_events (
      organization_id,
      event_type,
      event_data,
      created_at
    ) VALUES ($1, $2, $3, NOW())
  `, [organizationId, 'REVIEW_REPLIED', JSON.stringify(webhookData)]);
}

/**
 * Handle business info updated event
 */
async function handleBusinessInfoUpdated(organizationId: string, webhookData: any) {
  console.log(`🏢 Business info updated for organization ${organizationId}`);
  
  await pool.query(`
    INSERT INTO app.business_events (
      organization_id,
      event_type,
      event_data,
      created_at
    ) VALUES ($1, $2, $3, NOW())
  `, [organizationId, 'BUSINESS_INFO_UPDATED', JSON.stringify(webhookData)]);
}

/**
 * Get webhook events for an organization
 * GET /webhooks/events/:organizationId
 */
router.get('/events/:organizationId', async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await pool.query(`
      SELECT 
        id,
        event_type,
        event_data,
        received_at
      FROM app.webhook_events 
      WHERE organization_id = $1
      ORDER BY received_at DESC
      LIMIT $2 OFFSET $3
    `, [organizationId, limit, offset]);

    res.json({
      success: true,
      events: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching webhook events:', error);
    res.status(500).json({ error: 'Failed to fetch webhook events' });
  }
});

export default router;
