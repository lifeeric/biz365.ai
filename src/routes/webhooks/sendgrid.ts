/**
 * SendGrid Email Webhook Handler
 */

import { Router, Request, Response } from 'express';
import { pool } from '../../db/pg';

const router = Router();

/**
 * POST /webhooks/sendgrid - Handle SendGrid email events
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const events = req.body;

    console.log(`📧 SendGrid webhook received: ${events.length} events`);

    // Process each event
    for (const event of events) {
      await processEmailEvent(event);
    }

    res.sendStatus(200);
  } catch (error) {
    console.error('Error processing SendGrid webhook:', error);
    res.sendStatus(500);
  }
});

// =============================================
// EVENT PROCESSORS
// =============================================

async function processEmailEvent(event: any) {
  const {
    email,
    event: eventType,
    timestamp,
    sg_message_id,
    campaign_id,
    url,
    reason
  } = event;

  console.log(`📧 Email ${eventType}: ${email}`);

  try {
    // Update email status in database
    await pool.query(`
      INSERT INTO app.email_events (
        email, event_type, sg_message_id, campaign_id,
        url_clicked, reason, event_timestamp, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7), NOW())
    `, [
      email,
      eventType,
      sg_message_id,
      campaign_id || null,
      url || null,
      reason || null,
      timestamp
    ]);

    // Update campaign analytics if campaign_id exists
    if (campaign_id) {
      await updateCampaignAnalytics(campaign_id, eventType, event);
    }

    // Handle specific events
    switch (eventType) {
      case 'delivered':
        await handleEmailDelivered(event);
        break;

      case 'open':
        await handleEmailOpened(event);
        break;

      case 'click':
        await handleEmailClicked(event);
        break;

      case 'bounce':
      case 'dropped':
        await handleEmailBounced(event);
        break;

      case 'spam_report':
        await handleSpamReport(event);
        break;

      case 'unsubscribe':
        await handleUnsubscribe(event);
        break;
    }
  } catch (error) {
    console.error('Error processing email event:', error);
  }
}

async function handleEmailDelivered(event: any) {
  console.log('✅ Email delivered:', event.email);
  
  // Update campaign performance
  if (event.campaign_id) {
    await pool.query(`
      UPDATE app.campaign_performance
      SET delivered_count = delivered_count + 1
      WHERE campaign_id = $1 AND performance_date = CURRENT_DATE
    `, [event.campaign_id]);
  }
}

async function handleEmailOpened(event: any) {
  console.log('👁️ Email opened:', event.email);

  if (event.campaign_id) {
    await pool.query(`
      INSERT INTO app.campaign_analytics (
        campaign_id, event_type, event_data
      ) VALUES ($1, 'email_opened', $2)
    `, [event.campaign_id, JSON.stringify(event)]);

    await pool.query(`
      UPDATE app.campaign_performance
      SET opened_count = opened_count + 1
      WHERE campaign_id = $1 AND performance_date = CURRENT_DATE
    `, [event.campaign_id]);
  }
}

async function handleEmailClicked(event: any) {
  console.log('🖱️ Email clicked:', event.email, '-', event.url);

  if (event.campaign_id) {
    await pool.query(`
      INSERT INTO app.campaign_analytics (
        campaign_id, event_type, event_data
      ) VALUES ($1, 'email_clicked', $2)
    `, [event.campaign_id, JSON.stringify(event)]);

    await pool.query(`
      UPDATE app.campaign_performance
      SET clicked_count = clicked_count + 1
      WHERE campaign_id = $1 AND performance_date = CURRENT_DATE
    `, [event.campaign_id]);
  }
}

async function handleEmailBounced(event: any) {
  console.log('⚠️ Email bounced:', event.email, '-', event.reason);

  // Add to bounce list
  await pool.query(`
    INSERT INTO app.email_bounces (
      email, bounce_type, reason, created_at
    ) VALUES ($1, $2, $3, NOW())
    ON CONFLICT (email) DO UPDATE
    SET bounce_count = app.email_bounces.bounce_count + 1,
        last_bounce_at = NOW(),
        reason = $3
  `, [event.email, event.event, event.reason]);
}

async function handleSpamReport(event: any) {
  console.log('🚫 Spam report:', event.email);

  // Add to suppression list
  await pool.query(`
    INSERT INTO app.email_suppressions (
      email, suppression_type, reason, created_at
    ) VALUES ($1, 'spam', $2, NOW())
    ON CONFLICT (email) DO NOTHING
  `, [event.email, 'Marked as spam']);

  // Update customer status
  await pool.query(`
    UPDATE app.customers
    SET email_marketing_consent = FALSE
    WHERE email = $1
  `, [event.email]);
}

async function handleUnsubscribe(event: any) {
  console.log('📭 Unsubscribe:', event.email);

  // Update customer preferences
  await pool.query(`
    UPDATE app.customers
    SET newsletter_subscribed = FALSE,
        email_marketing_consent = FALSE
    WHERE email = $1
  `, [event.email]);

  // Add to suppression list
  await pool.query(`
    INSERT INTO app.email_suppressions (
      email, suppression_type, reason, created_at
    ) VALUES ($1, 'unsubscribe', 'User unsubscribed', NOW())
    ON CONFLICT (email) DO NOTHING
  `, [event.email]);
}

async function updateCampaignAnalytics(campaignId: string, eventType: string, event: any) {
  try {
    // Find organization_id from campaign
    const campaignResult = await pool.query(`
      SELECT organization_id FROM app.campaigns WHERE id = $1
    `, [campaignId]);

    if (campaignResult.rows.length > 0) {
      const organizationId = campaignResult.rows[0].organization_id;

      await pool.query(`
        INSERT INTO app.campaign_analytics (
          campaign_id, organization_id, event_type, event_data
        ) VALUES ($1, $2, $3, $4)
      `, [
        campaignId,
        organizationId,
        `email_${eventType}`,
        JSON.stringify(event)
      ]);
    }
  } catch (error) {
    console.error('Error updating campaign analytics:', error);
  }
}

export default router;
