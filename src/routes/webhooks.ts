import { Router, Request, Response } from 'express';
import { pool } from '../db/database';
import { GoogleBusinessService } from '../services/googleBusinessService';
import { GoogleReviewsService } from '../services/googleReviewsService';
import { pubsubService } from '../services/pubsubService';
// import { getWebSocketService } from '../services/websocketService';
import stripeWebhook from './webhooks/stripe';
import whatsappWebhook from './webhooks/whatsappBusiness';
import twilioWebhook from './webhooks/twilio';
import sendgridWebhook from './webhooks/sendgrid';

const router = Router();

// Register webhook handlers
router.use('/stripe', stripeWebhook);
router.use('/whatsapp', whatsappWebhook);
router.use('/twilio', twilioWebhook);
router.use('/sendgrid', sendgridWebhook);

/**
 * Google Business Profile Pub/Sub Webhook Endpoint
 * POST /webhooks/google/gbp/:organizationId
 * This endpoint receives push notifications from Google Pub/Sub when reviews change.
 */
router.post('/google/gbp/:organizationId', async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    const { message } = req.body;

    if (!message || !message.data) {
      console.warn('Received Pub/Sub message without data.');
      return res.status(400).send('Bad Request: Missing message data');
    }

    // Decode the base64 message data
    const data = Buffer.from(message.data, 'base64').toString('utf8');
    const parsedData = JSON.parse(data);

    console.log(`[Webhook] Google Business Profile event received for organization ${organizationId}:`, parsedData);

    // Process the webhook event
    await processGoogleBusinessWebhook(organizationId, parsedData);

    res.status(200).send('OK');
  } catch (error) {
    console.error('Error processing Google Business Profile webhook:', error);
    res.status(500).send('Internal Server Error');
  }
});

/**
 * Process Google Business Profile webhook events
 */
async function processGoogleBusinessWebhook(organizationId: string, eventData: any) {
  try {
    console.log(`Processing webhook event for organization ${organizationId}:`, eventData);

    // Store webhook event for audit
    await pool.query(`
      INSERT INTO webhook_events (organization_id, event_type, event_data, received_at, status)
      VALUES ($1, $2, $3, NOW(), 'processing')
    `, [organizationId, eventData.eventType || 'unknown', JSON.stringify(eventData)]);

    // Extract account and location information
    const accountId = eventData.accountId || extractAccountIdFromResource(eventData.resourceName);
    const locationId = eventData.locationId || extractLocationIdFromResource(eventData.resourceName);

    if (!accountId || !locationId) {
      throw new Error('Could not extract account ID or location ID from event data');
    }

    // Handle different event types
    switch (eventData.eventType) {
      case 'review.created':
        await handleReviewCreated(organizationId, accountId, locationId, eventData);
        break;
      case 'review.updated':
        await handleReviewUpdated(organizationId, accountId, locationId, eventData);
        break;
      case 'review.deleted':
        await handleReviewDeleted(organizationId, accountId, locationId, eventData);
        break;
      case 'review.reply.created':
      case 'review.reply.updated':
        await handleReviewReply(organizationId, accountId, locationId, eventData);
        break;
      default:
        console.log(`Unhandled event type: ${eventData.eventType}`);
    }

    // Mark event as processed
    await pool.query(`
      UPDATE webhook_events 
      SET processed_at = NOW(), status = 'processed'
      WHERE organization_id = $1 AND event_data->>'eventType' = $2
      ORDER BY received_at DESC LIMIT 1
    `, [organizationId, eventData.eventType]);

  } catch (error) {
    console.error('Error processing webhook event:', error);
    
    // Mark event as failed
    await pool.query(`
      UPDATE webhook_events 
      SET processed_at = NOW(), status = 'failed'
      WHERE organization_id = $1 AND event_data->>'eventType' = $2
      ORDER BY received_at DESC LIMIT 1
    `, [organizationId, eventData.eventType]);
  }
}

/**
 * Extract account ID from resource name
 */
function extractAccountIdFromResource(resourceName: string): string | null {
  if (!resourceName) return null;
  const parts = resourceName.split('/');
  const accountIndex = parts.findIndex(part => part === 'accounts');
  return accountIndex !== -1 && parts[accountIndex + 1] ? parts[accountIndex + 1] : null;
}

/**
 * Extract location ID from resource name
 */
function extractLocationIdFromResource(resourceName: string): string | null {
  if (!resourceName) return null;
  const parts = resourceName.split('/');
  const locationIndex = parts.findIndex(part => part === 'locations');
  return locationIndex !== -1 && parts[locationIndex + 1] ? parts[locationIndex + 1] : null;
}

/**
 * Handle review created event
 */
async function handleReviewCreated(organizationId: string, accountId: string, locationId: string, eventData: any) {
  try {
    console.log(`Processing new review for organization ${organizationId}`);

    // Sync the specific review using GoogleReviewsService
    const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
      organizationId,
      accountId,
      locationId
    );

    // Emit real-time update to connected clients
    // const websocketService = getWebSocketService();
    // if (websocketService) {
    //   // Get the latest review data for broadcasting
    //   const latestReview = await pool.query(`
    //     SELECT * FROM reviews 
    //     WHERE organization_id = $1 
    //       AND platform = 'google' 
    //       AND platform_review_id = $2
    //     ORDER BY created_at DESC 
    //     LIMIT 1
    //   `, [organizationId, eventData.reviewId]);

    //   if (latestReview.rows.length > 0) {
    //     websocketService.broadcastNewReview(organizationId, locationId, latestReview.rows[0]);
    //   }
    // }

    console.log(`Successfully processed new review for organization ${organizationId}`);
  } catch (error) {
    console.error('Error handling review created event:', error);
    throw error;
  }
}

/**
 * Handle review updated event
 */
async function handleReviewUpdated(organizationId: string, accountId: string, locationId: string, eventData: any) {
  try {
    console.log(`Processing review update for organization ${organizationId}`);

    // Sync the updated review
    const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
      organizationId,
      accountId,
      locationId
    );

    // Emit real-time update
    if ((global as any).io) {
      (global as any).io.to(`org_${organizationId}`).emit('review_updated', {
        organizationId,
        reviewId: eventData.reviewId,
        syncResult,
        timestamp: new Date().toISOString()
      });
    }

    console.log(`Successfully processed review update for organization ${organizationId}`);
  } catch (error) {
    console.error('Error handling review updated event:', error);
    throw error;
  }
}

/**
 * Handle review deleted event
 */
async function handleReviewDeleted(organizationId: string, accountId: string, locationId: string, eventData: any) {
  try {
    console.log(`Processing review deletion for organization ${organizationId}`);

    // Mark review as deleted in database
    if (eventData.reviewId) {
      await pool.query(`
        UPDATE reviews 
        SET is_public = false, updated_at = NOW()
        WHERE organization_id = $1 
          AND platform = 'google' 
          AND platform_review_id = $2
      `, [organizationId, eventData.reviewId]);
    }

    // Emit real-time update
    if ((global as any).io) {
      (global as any).io.to(`org_${organizationId}`).emit('review_deleted', {
        organizationId,
        reviewId: eventData.reviewId,
        timestamp: new Date().toISOString()
      });
    }

    console.log(`Successfully processed review deletion for organization ${organizationId}`);
  } catch (error) {
    console.error('Error handling review deleted event:', error);
    throw error;
  }
}

/**
 * Handle review reply events
 */
async function handleReviewReply(organizationId: string, accountId: string, locationId: string, eventData: any) {
  try {
    console.log(`Processing review reply for organization ${organizationId}`);

    // Sync the review to get updated reply
    const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
      organizationId,
      accountId,
      locationId
    );

    // Emit real-time update
    if ((global as any).io) {
      (global as any).io.to(`org_${organizationId}`).emit('review_reply_updated', {
        organizationId,
        reviewId: eventData.reviewId,
        syncResult,
        timestamp: new Date().toISOString()
      });
    }

    console.log(`Successfully processed review reply for organization ${organizationId}`);
  } catch (error) {
    console.error('Error handling review reply event:', error);
    throw error;
  }
}

/**
 * Health check endpoint for webhooks
 */
router.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Google Business Profile Webhooks'
  });
});

/**
 * Webhook status endpoint
 */
router.get('/status/:organizationId', async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.params;
    
    // Get recent webhook events
    const events = await pool.query(`
      SELECT event_type, status, received_at, processed_at
      FROM webhook_events 
      WHERE organization_id = $1 
      ORDER BY received_at DESC 
      LIMIT 10
    `, [organizationId]);

    // Get Pub/Sub subscription status
    const subscriptionStatus = await pubsubService.getSubscriptionStatus();

    res.json({
      success: true,
      data: {
        organizationId,
        recentEvents: events.rows,
        subscriptionStatus,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error getting webhook status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get webhook status'
    });
  }
});

export default router;