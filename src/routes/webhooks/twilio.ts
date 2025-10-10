/**
 * Twilio SMS/WhatsApp Webhook Handler
 */

import { Router, Request, Response } from 'express';
import { pool } from '../../db/pg';
import twilio from 'twilio';

const router = Router();

const authToken = process.env.TWILIO_AUTH_TOKEN || '';

/**
 * POST /webhooks/twilio/sms - Handle incoming SMS
 */
router.post('/sms', async (req: Request, res: Response) => {
  try {
    // Verify request came from Twilio
    const twilioSignature = req.headers['x-twilio-signature'] as string;
    const url = `https://api.biz365.ai/webhooks/twilio/sms`;
    
    if (process.env.TWILIO_WEBHOOK_VALIDATE === 'true' && authToken) {
      const isValid = twilio.validateRequest(
        authToken,
        twilioSignature,
        url,
        req.body
      );

      if (!isValid) {
        console.error('❌ Twilio SMS webhook signature verification failed');
        return res.sendStatus(403);
      }
    }

    const { MessageSid, From, To, Body, NumMedia } = req.body;

    console.log('📱 Twilio SMS received:', {
      sid: MessageSid,
      from: From,
      to: To,
      hasMedia: NumMedia > 0
    });

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get or create thread
      const threadResult = await client.query(`
        SELECT id, organization_id FROM app.chat_threads
        WHERE phone_number = $1 AND platform = 'sms'
        LIMIT 1
      `, [From]);

      let threadId: string;
      let organizationId: string;

      if (threadResult.rows.length === 0) {
        // Create new SMS thread
        const newThread = await client.query(`
          INSERT INTO app.chat_threads (
            organization_id, phone_number, platform, status,
            consent_status, last_message_at
          ) 
          SELECT id, $1, 'sms', 'active', 'opted_in', NOW()
          FROM app.organizations
          WHERE id IN (
            SELECT organization_id FROM app.users LIMIT 1
          )
          RETURNING id, organization_id
        `, [From]);

        threadId = newThread.rows[0].id;
        organizationId = newThread.rows[0].organization_id;
      } else {
        threadId = threadResult.rows[0].id;
        organizationId = threadResult.rows[0].organization_id;

        // Update thread
        await client.query(`
          UPDATE app.chat_threads
          SET last_message_at = NOW(),
              unread_count = unread_count + 1
          WHERE id = $1
        `, [threadId]);
      }

      // Save message
      await client.query(`
        INSERT INTO app.chat_messages (
          organization_id, thread_id, sender_type, content,
          message_type, external_message_id, status
        ) VALUES ($1, $2, 'customer', $3, 'text', $4, 'received')
      `, [
        organizationId,
        threadId,
        Body || '',
        MessageSid
      ]);

      await client.query('COMMIT');
      console.log('✅ SMS message saved');
      
      // Respond with TwiML (optional auto-reply)
      res.type('text/xml');
      res.send(`
        <?xml version="1.0" encoding="UTF-8"?>
        <Response>
          <Message>Thank you for contacting us! We'll respond shortly.</Message>
        </Response>
      `);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error handling SMS:', error);
      res.sendStatus(500);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Twilio SMS webhook error:', error);
    res.sendStatus(500);
  }
});

/**
 * POST /webhooks/twilio/status - Handle SMS status callbacks
 */
router.post('/status', async (req: Request, res: Response) => {
  try {
    const { MessageSid, MessageStatus, ErrorCode } = req.body;

    console.log('📊 Twilio SMS status:', {
      sid: MessageSid,
      status: MessageStatus,
      error: ErrorCode
    });

    await pool.query(`
      UPDATE app.chat_messages
      SET status = $1,
          external_status = $2,
          updated_at = NOW()
      WHERE external_message_id = $3
    `, [
      MessageStatus,
      JSON.stringify(req.body),
      MessageSid
    ]);

    res.sendStatus(200);
  } catch (error) {
    console.error('Error handling Twilio status:', error);
    res.sendStatus(500);
  }
});

/**
 * POST /webhooks/twilio/whatsapp - Handle WhatsApp via Twilio
 */
router.post('/whatsapp', async (req: Request, res: Response) => {
  try {
    // Verify request came from Twilio
    const twilioSignature = req.headers['x-twilio-signature'] as string;
    const url = `https://api.biz365.ai/webhooks/twilio/whatsapp`;
    
    if (process.env.TWILIO_WEBHOOK_VALIDATE === 'true' && authToken) {
      const isValid = twilio.validateRequest(
        authToken,
        twilioSignature,
        url,
        req.body
      );

      if (!isValid) {
        console.error('❌ Twilio WhatsApp webhook signature verification failed');
        return res.sendStatus(403);
      }
    }

    const { MessageSid, From, To, Body } = req.body;

    console.log('💬 Twilio WhatsApp received:', {
      sid: MessageSid,
      from: From,
      to: To
    });

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Remove 'whatsapp:' prefix from phone numbers
      const customerPhone = From.replace('whatsapp:', '');

      // Get or create thread
      const threadResult = await client.query(`
        SELECT id, organization_id FROM app.chat_threads
        WHERE phone_number = $1 AND platform = 'whatsapp'
        LIMIT 1
      `, [customerPhone]);

      let threadId: string;
      let organizationId: string;

      if (threadResult.rows.length === 0) {
        // Create new WhatsApp thread
        const newThread = await client.query(`
          INSERT INTO app.chat_threads (
            organization_id, phone_number, platform, status,
            consent_status, session_active, session_expires_at, last_message_at
          ) 
          SELECT id, $1, 'whatsapp', 'active', 'opted_in', TRUE, NOW() + INTERVAL '24 hours', NOW()
          FROM app.organizations
          LIMIT 1
          RETURNING id, organization_id
        `, [customerPhone]);

        threadId = newThread.rows[0].id;
        organizationId = newThread.rows[0].organization_id;
      } else {
        threadId = threadResult.rows[0].id;
        organizationId = threadResult.rows[0].organization_id;

        // Update thread
        await client.query(`
          UPDATE app.chat_threads
          SET last_message_at = NOW(),
              session_active = TRUE,
              session_expires_at = NOW() + INTERVAL '24 hours',
              unread_count = unread_count + 1
          WHERE id = $1
        `, [threadId]);
      }

      // Save message
      await client.query(`
        INSERT INTO app.chat_messages (
          organization_id, thread_id, sender_type, content,
          message_type, external_message_id, status
        ) VALUES ($1, $2, 'customer', $3, 'text', $4, 'received')
      `, [
        organizationId,
        threadId,
        Body || '',
        MessageSid
      ]);

      await client.query('COMMIT');
      console.log('✅ Twilio WhatsApp message saved');
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error handling Twilio WhatsApp:', error);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Twilio WhatsApp webhook error:', error);
  }
});

export default router;
