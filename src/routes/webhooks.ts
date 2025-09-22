import { Router, Request, Response } from 'express';
import { pool } from '../db/database';
import { GoogleBusinessService } from '../services/googleBusinessService';

const router = Router();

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
    // Store webhook event for audit
    await pool.query(`
      INSERT INTO app.webhook_events (organization_id, event_type, event_data, received_at, status)
      VALUES ($1, $2, $3, NOW(), 'processing')
    `, [organizationId, eventData.eventType || 'unknown', JSON.stringify(eventData)]);

    // Handle different event types
    switch (eventData.eventType) {
      case 'review.created':
      case 'review.updated':
        await handleReviewEvent(organizationId, eventData);
        break;
      case 'review.reply.created':
      case 'review.reply.updated':
        await handleReviewReplyEvent(organizationId, eventData);
        break;
      default:
        console.log(`Unhandled event type: ${eventData.eventType}`);
    }

    // Mark event as processed
    await pool.query(`
      UPDATE app.webhook_events 
      SET processed_at = NOW(), status = 'processed'
      WHERE organization_id = $1 AND event_data->>'eventType' = $2
      ORDER BY received_at DESC LIMIT 1
    `, [organizationId, eventData.eventType]);

  } catch (error) {
    console.error('Error processing webhook event:', error);
    
    // Mark event as failed
    await pool.query(`
      UPDATE app.webhook_events 
      SET processed_at = NOW(), status = 'failed'
      WHERE organization_id = $1 AND event_data->>'eventType' = $2
      ORDER BY received_at DESC LIMIT 1
    `, [organizationId, eventData.eventType]);
  }
}

/**
 * Handle review creation/update events
 */
async function handleReviewEvent(organizationId: string, eventData: any) {
  try {
    const { accountId, locationId, reviewId } = eventData.resourceName?.match(/accounts\/([^/]+)\/locations\/([^/]+)\/reviews\/([^/]+)/) || [];
    
    if (!accountId || !locationId || !reviewId) {
      console.warn('Invalid resource name format:', eventData.resourceName);
      return;
    }

    // Get all reviews and find the specific one
    const reviews = await GoogleBusinessService.getReviews(organizationId, accountId, locationId);
    const review = reviews.find(r => r.name === `accounts/${accountId}/locations/${locationId}/reviews/${reviewId}`);
    
    if (!review) {
      console.warn('Review not found:', reviewId);
      return;
    }

    // Find the business in our database
    const businessResult = await pool.query(`
      SELECT id FROM app.businesses 
      WHERE organization_id = $1 AND google_business_profile_id = $2
    `, [organizationId, `accounts/${accountId}/locations/${locationId}`]);

    if (businessResult.rows.length === 0) {
      console.warn('Business not found for organization:', organizationId);
      return;
    }

    const businessId = businessResult.rows[0].id;

    // Check if review already exists
    const existingReview = await pool.query(`
      SELECT id FROM app.reviews 
      WHERE establishment_id = $1 AND platform_review_id = $2
    `, [businessId, review.name]);

    if (existingReview.rows.length > 0) {
      // Update existing review
      await pool.query(`
        UPDATE app.reviews 
        SET 
          reviewer_name = $1,
          reviewer_avatar_url = $2,
          rating = $3,
          content = $4,
          created_at = $5,
          business_response = $6,
          response_created_at = $7,
          sentiment = $8,
          updated_at = NOW()
        WHERE establishment_id = $9 AND platform_review_id = $10
      `, [
        review.reviewer?.displayName || 'Anonymous',
        review.reviewer?.profilePhotoUrl || null,
        review.starRating,
        review.comment || '',
        review.createTime ? new Date(review.createTime) : null,
        review.reviewReply?.comment || null,
        review.reviewReply?.updateTime ? new Date(review.reviewReply.updateTime) : null,
        parseInt(review.starRating) >= 4 ? 'positive' : parseInt(review.starRating) >= 3 ? 'neutral' : 'negative',
        businessId,
        review.name
      ]);
    } else {
      // Insert new review
      await pool.query(`
        INSERT INTO app.reviews (
          establishment_id, platform, platform_review_id, reviewer_name,
          reviewer_avatar_url, rating, content, created_at,
          business_response, response_created_at, sentiment
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        businessId,
        'google',
        review.name,
        review.reviewer?.displayName || 'Anonymous',
        review.reviewer?.profilePhotoUrl || null,
        review.starRating,
        review.comment || '',
        review.createTime ? new Date(review.createTime) : null,
        review.reviewReply?.comment || null,
        review.reviewReply?.updateTime ? new Date(review.reviewReply.updateTime) : null,
        parseInt(review.starRating) >= 4 ? 'positive' : parseInt(review.starRating) >= 3 ? 'neutral' : 'negative'
      ]);
    }

    console.log(`Successfully processed review event for business ${businessId}`);

  } catch (error) {
    console.error('Error handling review event:', error);
    throw error;
  }
}

/**
 * Handle review reply events
 */
async function handleReviewReplyEvent(organizationId: string, eventData: any) {
  try {
    const { accountId, locationId, reviewId } = eventData.resourceName?.match(/accounts\/([^/]+)\/locations\/([^/]+)\/reviews\/([^/]+)/) || [];
    
    if (!accountId || !locationId || !reviewId) {
      console.warn('Invalid resource name format:', eventData.resourceName);
      return;
    }

    // Find the business in our database
    const businessResult = await pool.query(`
      SELECT id FROM app.businesses 
      WHERE organization_id = $1 AND google_business_profile_id = $2
    `, [organizationId, `accounts/${accountId}/locations/${locationId}`]);

    if (businessResult.rows.length === 0) {
      console.warn('Business not found for organization:', organizationId);
      return;
    }

    const businessId = businessResult.rows[0].id;

    // Update the review with the new reply
    await pool.query(`
      UPDATE app.reviews 
      SET 
        business_response = $1,
        response_created_at = NOW(),
        updated_at = NOW()
      WHERE establishment_id = $2 AND platform_review_id = $3
    `, [eventData.reply?.comment || '', businessId, `accounts/${accountId}/locations/${locationId}/reviews/${reviewId}`]);

    console.log(`Successfully processed review reply event for business ${businessId}`);

  } catch (error) {
    console.error('Error handling review reply event:', error);
    throw error;
  }
}

export default router;