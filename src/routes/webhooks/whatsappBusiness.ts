/**
 * WhatsApp Business API Webhook Handler
 */

import { Router, Request, Response } from 'express';
import { pool } from '../../db/pg';
import crypto from 'crypto';

const router = Router();

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'biz365_whatsapp_verify_token_2024';
const APP_SECRET = process.env.WHATSAPP_APP_SECRET || '';

/**
 * GET /webhooks/whatsapp - Webhook verification
 */
router.get('/', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('✅ WhatsApp webhook verified');
    res.status(200).send(challenge);
  } else {
    console.error('❌ WhatsApp webhook verification failed');
    res.sendStatus(403);
  }
});

/**
 * POST /webhooks/whatsapp - Handle WhatsApp webhook events
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    // Verify webhook signature (if app secret is configured)
    if (APP_SECRET) {
      const signature = req.headers['x-hub-signature-256'] as string;
      
      if (signature) {
        const expectedSignature = crypto
          .createHmac('sha256', APP_SECRET)
          .update(JSON.stringify(req.body))
          .digest('hex');
        
        if (`sha256=${expectedSignature}` !== signature) {
          console.error('❌ WhatsApp webhook signature verification failed');
          return res.sendStatus(403);
        }
      }
    }

    const data = req.body;

    // Acknowledge receipt immediately
    res.sendStatus(200);

    // Process webhook asynchronously
    if (data.object === 'whatsapp_business_account') {
      for (const entry of data.entry || []) {
        for (const change of entry.changes || []) {
          await processWhatsAppChange(change);
        }
      }
    }
  } catch (error) {
    console.error('Error processing WhatsApp webhook:', error);
    res.sendStatus(500);
  }
});

// =============================================
// WEBHOOK EVENT PROCESSORS
// =============================================

async function processWhatsAppChange(change: any) {
  const value = change.value;
  
  if (!value) return;

  // Handle incoming messages
  if (value.messages) {
    for (const message of value.messages) {
      await handleIncomingMessage(message, value.metadata);
    }
  }

  // Handle message status updates
  if (value.statuses) {
    for (const status of value.statuses) {
      await handleMessageStatus(status);
    }
  }
}

async function handleIncomingMessage(message: any, metadata: any) {
  console.log('📥 WhatsApp message received:', message.id);

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    // Get or create thread
    const threadResult = await client.query(`
      SELECT id, organization_id FROM app.chat_threads
      WHERE phone_number = $1
      LIMIT 1
    `, [message.from]);

    let threadId: string;
    let organizationId: string;

    if (threadResult.rows.length === 0) {
      // Create new thread
      const newThread = await client.query(`
        INSERT INTO app.chat_threads (
          organization_id, phone_number, platform, status,
          consent_status, last_message_at
        ) VALUES ($1, $2, 'whatsapp', 'active', 'opted_in', NOW())
        RETURNING id, organization_id
      `, [metadata.phone_number_id, message.from]);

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
    let messageContent = '';
    let messageType = 'text';
    let mediaUrl = null;

    if (message.type === 'text') {
      messageContent = message.text.body;
    } else if (message.type === 'image') {
      messageContent = message.image.caption || 'Image';
      messageType = 'image';
      mediaUrl = message.image.id;
    } else if (message.type === 'video') {
      messageContent = 'Video message';
      messageType = 'video';
      mediaUrl = message.video.id;
    } else if (message.type === 'audio') {
      messageContent = 'Audio message';
      messageType = 'audio';
      mediaUrl = message.audio.id;
    } else if (message.type === 'document') {
      messageContent = message.document.filename || 'Document';
      messageType = 'document';
      mediaUrl = message.document.id;
    }

    await client.query(`
      INSERT INTO app.chat_messages (
        organization_id, thread_id, sender_type, content,
        message_type, media_url, whatsapp_message_id, status
      ) VALUES ($1, $2, 'customer', $3, $4, $5, $6, 'received')
    `, [
      organizationId,
      threadId,
      messageContent,
      messageType,
      mediaUrl,
      message.id
    ]);

    await client.query('COMMIT');
    console.log('✅ WhatsApp message saved');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error handling incoming WhatsApp message:', error);
  } finally {
    client.release();
  }
}

async function handleMessageStatus(status: any) {
  console.log('📊 WhatsApp message status:', status.id, '-', status.status);

  try {
    await pool.query(`
      UPDATE app.chat_messages
      SET status = $1,
          whatsapp_status = $2,
          updated_at = NOW()
      WHERE whatsapp_message_id = $3
    `, [
      status.status,
      JSON.stringify(status),
      status.id
    ]);
  } catch (error) {
    console.error('Error updating message status:', error);
  }
}

export default router;
