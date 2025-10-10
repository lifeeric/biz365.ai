/**
 * WhatsApp Chat API Routes
 * Handles two-way WhatsApp messaging with consent management
 */

import { Router } from 'express';
import { WhatsAppChatService } from '../services/whatsappChatService';

const router = Router();

// Middleware to extract organization ID from JWT token
const getOrganizationId = (req: any) => {
  return req.user?.organizationId || req.user?.organization_id;
};

/**
 * @route GET /api/whatsapp/threads
 * @desc Get all chat threads for organization
 * @access Private
 */
router.get('/threads', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      status: req.query.status,
      assignedTo: req.query.assignedTo,
      consentStatus: req.query.consentStatus,
      search: req.query.search,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };

    const threads = await WhatsAppChatService.getThreads(organizationId, filters);
    res.json({ success: true, data: threads });
  } catch (error) {
    console.error('Error fetching chat threads:', error);
    res.status(500).json({ error: 'Failed to fetch chat threads' });
  }
});

/**
 * @route GET /api/whatsapp/threads/:threadId
 * @desc Get a specific chat thread
 * @access Private
 */
router.get('/threads/:threadId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const thread = await WhatsAppChatService.getThreadById(req.params.threadId, organizationId);
    if (!thread) {
      return res.status(404).json({ error: 'Chat thread not found' });
    }

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error('Error fetching chat thread:', error);
    res.status(500).json({ error: 'Failed to fetch chat thread' });
  }
});

/**
 * @route PUT /api/whatsapp/threads/:threadId
 * @desc Update a chat thread
 * @access Private
 */
router.put('/threads/:threadId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const thread = await WhatsAppChatService.updateThread(
      req.params.threadId,
      organizationId,
      req.body
    );

    if (!thread) {
      return res.status(404).json({ error: 'Chat thread not found' });
    }

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error('Error updating chat thread:', error);
    res.status(500).json({ error: 'Failed to update chat thread' });
  }
});

/**
 * @route POST /api/whatsapp/threads/:threadId/messages
 * @desc Send a message in a chat thread
 * @access Private
 */
router.post('/threads/:threadId/messages', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const messageData = {
      organizationId,
      threadId: req.params.threadId,
      senderType: req.body.senderType || 'agent',
      senderId: req.user?.id,
      content: req.body.content,
      messageType: req.body.messageType || 'text',
      mediaUrl: req.body.mediaUrl,
      templateId: req.body.templateId,
      templateVariables: req.body.templateVariables
    };

    const message = await WhatsAppChatService.sendMessage(messageData);
    res.status(201).json({ success: true, data: message });
  } catch (error) {
    console.error('Error sending message:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage.includes('not opted in')) {
      return res.status(400).json({ error: 'Customer has not opted in for WhatsApp messages' });
    }
    if (errorMessage.includes('session expired')) {
      return res.status(400).json({ error: '24-hour session expired. Please use an approved template.' });
    }
    res.status(500).json({ error: 'Failed to send message' });
  }
});

/**
 * @route GET /api/whatsapp/threads/:threadId/messages
 * @desc Get messages for a chat thread
 * @access Private
 */
router.get('/threads/:threadId/messages', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const limit = req.query.limit ? parseInt(req.query.limit) : 50;
    const messages = await WhatsAppChatService.getMessages(
      req.params.threadId,
      organizationId,
      limit
    );

    res.json({ success: true, data: messages });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

/**
 * @route POST /api/whatsapp/threads/:threadId/read
 * @desc Mark messages as read
 * @access Private
 */
router.post('/threads/:threadId/read', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    await WhatsAppChatService.markAsRead(req.params.threadId, organizationId);
    res.json({ success: true, message: 'Messages marked as read' });
  } catch (error) {
    console.error('Error marking messages as read:', error);
    res.status(500).json({ error: 'Failed to mark messages as read' });
  }
});

/**
 * @route POST /api/whatsapp/threads/:threadId/consent
 * @desc Update consent status for a thread
 * @access Private
 */
router.post('/threads/:threadId/consent', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const { consentStatus, source } = req.body;
    if (!consentStatus || !['opted_in', 'opted_out'].includes(consentStatus)) {
      return res.status(400).json({ error: 'Invalid consent status' });
    }

    const thread = await WhatsAppChatService.updateConsent(
      req.params.threadId,
      organizationId,
      consentStatus,
      source || 'manual'
    );

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error('Error updating consent:', error);
    res.status(500).json({ error: 'Failed to update consent' });
  }
});

/**
 * @route GET /api/whatsapp/templates
 * @desc Get WhatsApp templates
 * @access Private
 */
router.get('/templates', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      status: req.query.status,
      category: req.query.category
    };

    const templates = await WhatsAppChatService.getTemplates(organizationId, filters);
    res.json({ success: true, data: templates });
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

/**
 * @route POST /api/whatsapp/templates
 * @desc Create a WhatsApp template
 * @access Private
 */
router.post('/templates', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const templateData = {
      ...req.body,
      organizationId,
      createdBy: req.user?.id
    };

    const template = await WhatsAppChatService.createTemplate(templateData);
    res.status(201).json({ success: true, data: template });
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

/**
 * @route GET /api/whatsapp/quick-replies
 * @desc Get quick replies
 * @access Private
 */
router.get('/quick-replies', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const quickReplies = await WhatsAppChatService.getQuickReplies(organizationId);
    res.json({ success: true, data: quickReplies });
  } catch (error) {
    console.error('Error fetching quick replies:', error);
    res.status(500).json({ error: 'Failed to fetch quick replies' });
  }
});

/**
 * @route POST /api/whatsapp/quick-replies
 * @desc Create or update quick reply
 * @access Private
 */
router.post('/quick-replies', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const { shortcut, content, category } = req.body;
    if (!shortcut || !content) {
      return res.status(400).json({ error: 'Shortcut and content are required' });
    }

    const quickReply = await WhatsAppChatService.saveQuickReply(
      organizationId,
      shortcut,
      content,
      category
    );

    res.json({ success: true, data: quickReply });
  } catch (error) {
    console.error('Error saving quick reply:', error);
    res.status(500).json({ error: 'Failed to save quick reply' });
  }
});

/**
 * @route GET /api/whatsapp/analytics
 * @desc Get WhatsApp analytics
 * @access Private
 */
router.get('/analytics', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const dateRange = req.query.start && req.query.end ? {
      start: new Date(req.query.start),
      end: new Date(req.query.end)
    } : undefined;

    const analytics = await WhatsAppChatService.getAnalytics(organizationId, dateRange);
    res.json({ success: true, data: analytics });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

/**
 * @route GET /api/whatsapp/threads/:threadId/export
 * @desc Export thread transcript
 * @access Private
 */
router.get('/threads/:threadId/export', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const transcript = await WhatsAppChatService.exportTranscript(
      req.params.threadId,
      organizationId
    );

    res.json({ success: true, data: transcript });
  } catch (error) {
    console.error('Error exporting transcript:', error);
    res.status(500).json({ error: 'Failed to export transcript' });
  }
});

/**
 * @route POST /api/whatsapp/webhook
 * @desc WhatsApp webhook endpoint for incoming messages
 * @access Public (with verification)
 */
router.post('/webhook', async (req: any, res: any) => {
  try {
    // TODO: Implement WhatsApp webhook verification and message processing
    // This would handle incoming messages from WhatsApp Business API
    
    const { body } = req;
    console.log('WhatsApp webhook received:', JSON.stringify(body, null, 2));
    
    // For now, just acknowledge receipt
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error processing WhatsApp webhook:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

export default router;
