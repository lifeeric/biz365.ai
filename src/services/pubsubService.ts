import { PubSub } from '@google-cloud/pubsub';
import { runtimeEnv } from '../config/runtimeEnv';
import { GoogleReviewsService } from './googleReviewsService';
import { pool } from '../db/database';

export interface PubSubMessage {
  data: string;
  attributes: { [key: string]: string };
  messageId: string;
  publishTime: string;
  ack: () => void;
  nack: () => void;
}

export interface GoogleBusinessEvent {
  eventType: 'review.created' | 'review.updated' | 'review.deleted' | 'review.reply.created' | 'review.reply.updated';
  resourceName: string;
  locationId: string;
  accountId: string;
  reviewId?: string;
  timestamp: string;
  metadata?: any;
}

export class PubSubService {
  private pubsub: PubSub;
  private subscription: any;

  constructor() {
    this.pubsub = new PubSub({
      projectId: runtimeEnv.gcpProjectId,
    });
  }

  /**
   * Initialize Pub/Sub subscription for Google Business Profile events
   */
  async initializeSubscription(): Promise<void> {
    try {
      if (!runtimeEnv.pubsubReviewsSubscription) {
        console.warn('Pub/Sub subscription not configured, skipping initialization');
        return;
      }

      this.subscription = this.pubsub.subscription(runtimeEnv.pubsubReviewsSubscription);
      
      // Set up message handler
      this.subscription.on('message', this.handleMessage.bind(this));
      this.subscription.on('error', this.handleError.bind(this));

      console.log(`Pub/Sub subscription initialized: ${runtimeEnv.pubsubReviewsSubscription}`);
    } catch (error) {
      console.error('Failed to initialize Pub/Sub subscription:', error);
      throw error;
    }
  }

  /**
   * Handle incoming Pub/Sub messages
   */
  private async handleMessage(message: PubSubMessage): Promise<void> {
    try {
      console.log('Received Pub/Sub message:', message.messageId);

      // Decode the message data
      const data = Buffer.from(message.data, 'base64').toString('utf8');
      const eventData: GoogleBusinessEvent = JSON.parse(data);

      console.log('Processing Google Business Profile event:', eventData);

      // Process the event based on type
      await this.processGoogleBusinessEvent(eventData);

      // Acknowledge the message
      message.ack();
    } catch (error) {
      console.error('Error processing Pub/Sub message:', error);
      // Don't acknowledge the message so it can be retried
      message.nack();
    }
  }

  /**
   * Handle Pub/Sub subscription errors
   */
  private handleError(error: Error): void {
    console.error('Pub/Sub subscription error:', error);
  }

  /**
   * Process Google Business Profile events
   */
  private async processGoogleBusinessEvent(event: GoogleBusinessEvent): Promise<void> {
    try {
      // Extract organization ID from resource name or metadata
      const organizationId = await this.extractOrganizationId(event);
      
      if (!organizationId) {
        console.warn('Could not extract organization ID from event:', event);
        return;
      }

      switch (event.eventType) {
        case 'review.created':
          await this.handleReviewCreated(organizationId, event);
          break;
        case 'review.updated':
          await this.handleReviewUpdated(organizationId, event);
          break;
        case 'review.deleted':
          await this.handleReviewDeleted(organizationId, event);
          break;
        case 'review.reply.created':
        case 'review.reply.updated':
          await this.handleReviewReply(organizationId, event);
          break;
        default:
          console.log('Unhandled event type:', event.eventType);
      }
    } catch (error) {
      console.error('Error processing Google Business Profile event:', error);
    }
  }

  /**
   * Extract organization ID from event data
   */
  private async extractOrganizationId(event: GoogleBusinessEvent): Promise<string | null> {
    try {
      // Try to find organization by account ID and location ID
      const result = await pool.query(`
        SELECT organization_id 
        FROM google_business_accounts 
        WHERE google_account_id = $1
        LIMIT 1
      `, [event.accountId]);

      if (result.rows.length > 0) {
        return result.rows[0].organization_id;
      }

      // Fallback: try to extract from resource name
      const resourceParts = event.resourceName.split('/');
      if (resourceParts.length >= 4) {
        const accountId = resourceParts[3];
        const locationResult = await pool.query(`
          SELECT organization_id 
          FROM google_business_accounts 
          WHERE google_account_id = $1
          LIMIT 1
        `, [accountId]);
        
        if (locationResult.rows.length > 0) {
          return locationResult.rows[0].organization_id;
        }
      }

      return null;
    } catch (error) {
      console.error('Error extracting organization ID:', error);
      return null;
    }
  }

  /**
   * Handle new review created event
   */
  private async handleReviewCreated(organizationId: string, event: GoogleBusinessEvent): Promise<void> {
    try {
      console.log(`Processing new review for organization ${organizationId}`);

      // Sync the specific review
      const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
        organizationId,
        event.accountId,
        event.locationId
      );

      // Emit real-time update to connected clients (if Socket.IO is available)
      if ((global as any).io) {
        (global as any).io.to(`org_${organizationId}`).emit('review_created', {
          organizationId,
          reviewId: event.reviewId,
          syncResult,
          timestamp: new Date().toISOString()
        });

        // Update statistics
        const statistics = await GoogleReviewsService.getReviewStatistics(organizationId);
        (global as any).io.to(`org_${organizationId}`).emit('review_statistics_updated', {
          organizationId,
          statistics,
          timestamp: new Date().toISOString()
        });
      }

      console.log(`Successfully processed new review for organization ${organizationId}`);
    } catch (error) {
      console.error('Error handling review created event:', error);
    }
  }

  /**
   * Handle review updated event
   */
  private async handleReviewUpdated(organizationId: string, event: GoogleBusinessEvent): Promise<void> {
    try {
      console.log(`Processing review update for organization ${organizationId}`);

      // Sync the updated review
      const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
        organizationId,
        event.accountId,
        event.locationId
      );

      // Emit real-time update
      if ((global as any).io) {
        (global as any).io.to(`org_${organizationId}`).emit('review_updated', {
          organizationId,
          reviewId: event.reviewId,
          syncResult,
          timestamp: new Date().toISOString()
        });
      }

      console.log(`Successfully processed review update for organization ${organizationId}`);
    } catch (error) {
      console.error('Error handling review updated event:', error);
    }
  }

  /**
   * Handle review deleted event
   */
  private async handleReviewDeleted(organizationId: string, event: GoogleBusinessEvent): Promise<void> {
    try {
      console.log(`Processing review deletion for organization ${organizationId}`);

      // Mark review as deleted in database
      if (event.reviewId) {
        await pool.query(`
          UPDATE reviews 
          SET is_public = false, updated_at = NOW()
          WHERE organization_id = $1 
            AND platform = 'google' 
            AND platform_review_id = $2
        `, [organizationId, event.reviewId]);
      }

      // Emit real-time update
      if ((global as any).io) {
        (global as any).io.to(`org_${organizationId}`).emit('review_deleted', {
          organizationId,
          reviewId: event.reviewId,
          timestamp: new Date().toISOString()
        });
      }

      console.log(`Successfully processed review deletion for organization ${organizationId}`);
    } catch (error) {
      console.error('Error handling review deleted event:', error);
    }
  }

  /**
   * Handle review reply events
   */
  private async handleReviewReply(organizationId: string, event: GoogleBusinessEvent): Promise<void> {
    try {
      console.log(`Processing review reply for organization ${organizationId}`);

      // Sync the review to get updated reply
      const syncResult = await GoogleReviewsService.syncReviewsToDatabase(
        organizationId,
        event.accountId,
        event.locationId
      );

      // Emit real-time update
      if ((global as any).io) {
        (global as any).io.to(`org_${organizationId}`).emit('review_reply_updated', {
          organizationId,
          reviewId: event.reviewId,
          syncResult,
          timestamp: new Date().toISOString()
        });
      }

      console.log(`Successfully processed review reply for organization ${organizationId}`);
    } catch (error) {
      console.error('Error handling review reply event:', error);
    }
  }

  /**
   * Setup webhook for a specific business location
   */
  async setupWebhook(organizationId: string, accountId: string, locationId: string): Promise<void> {
    try {
      // Get access token for the organization
      const result = await pool.query(`
        SELECT access_token 
        FROM google_business_accounts 
        WHERE organization_id = $1 AND google_account_id = $2
        ORDER BY created_at DESC 
        LIMIT 1
      `, [organizationId, accountId]);

      if (result.rows.length === 0) {
        throw new Error('Google Business Profile not connected for this organization');
      }

      const accessToken = result.rows[0].access_token;

      // Configure webhook settings
      const webhookConfig = {
        notificationSettings: {
          notifications: [
            {
              notificationType: 'NEW_REVIEW',
              enabled: true
            },
            {
              notificationType: 'UPDATED_REVIEW',
              enabled: true
            },
            {
              notificationType: 'REVIEW_REPLY',
              enabled: true
            }
          ],
          pubsubTopic: runtimeEnv.pubsubReviewsTopic
        }
      };

      const response = await fetch(
        `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/notificationSettings`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(webhookConfig),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to setup webhook: ${response.statusText}`);
      }

      console.log(`Webhook setup successful for organization ${organizationId}, location ${locationId}`);
    } catch (error) {
      console.error('Error setting up webhook:', error);
      throw error;
    }
  }

  /**
   * Remove webhook for a specific business location
   */
  async removeWebhook(organizationId: string, accountId: string, locationId: string): Promise<void> {
    try {
      // Get access token for the organization
      const result = await pool.query(`
        SELECT access_token 
        FROM google_business_accounts 
        WHERE organization_id = $1 AND google_account_id = $2
        ORDER BY created_at DESC 
        LIMIT 1
      `, [organizationId, accountId]);

      if (result.rows.length === 0) {
        throw new Error('Google Business Profile not connected for this organization');
      }

      const accessToken = result.rows[0].access_token;

      // Disable webhook settings
      const webhookConfig = {
        notificationSettings: {
          notifications: [
            {
              notificationType: 'NEW_REVIEW',
              enabled: false
            },
            {
              notificationType: 'UPDATED_REVIEW',
              enabled: false
            },
            {
              notificationType: 'REVIEW_REPLY',
              enabled: false
            }
          ]
        }
      };

      const response = await fetch(
        `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/notificationSettings`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(webhookConfig),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to remove webhook: ${response.statusText}`);
      }

      console.log(`Webhook removed for organization ${organizationId}, location ${locationId}`);
    } catch (error) {
      console.error('Error removing webhook:', error);
      throw error;
    }
  }

  /**
   * Publish a test message to the topic
   */
  async publishTestMessage(organizationId: string, accountId: string, locationId: string): Promise<void> {
    try {
      const topic = this.pubsub.topic(runtimeEnv.pubsubReviewsTopic);
      
      const testEvent: GoogleBusinessEvent = {
        eventType: 'review.created',
        resourceName: `accounts/${accountId}/locations/${locationId}/reviews/test-review-id`,
        locationId,
        accountId,
        reviewId: 'test-review-id',
        timestamp: new Date().toISOString(),
        metadata: {
          organizationId,
          test: true
        }
      };

      const messageBuffer = Buffer.from(JSON.stringify(testEvent));
      
      await topic.publish(messageBuffer, {
        organizationId,
        eventType: 'test'
      });

      console.log(`Test message published for organization ${organizationId}`);
    } catch (error) {
      console.error('Error publishing test message:', error);
      throw error;
    }
  }

  /**
   * Get subscription status and statistics
   */
  async getSubscriptionStatus(): Promise<{
    isActive: boolean;
    messageCount: number;
    lastMessageTime?: Date;
    errorCount: number;
  }> {
    try {
      if (!this.subscription) {
        return {
          isActive: false,
          messageCount: 0,
          errorCount: 0
        };
      }

      const [subscription] = await this.subscription.getMetadata();
      
      return {
        isActive: true,
        messageCount: parseInt(subscription.numUndeliveredMessages || '0'),
        lastMessageTime: subscription.lastMessageTime ? new Date(subscription.lastMessageTime) : undefined,
        errorCount: 0 // This would need to be tracked separately
      };
    } catch (error) {
      console.error('Error getting subscription status:', error);
      return {
        isActive: false,
        messageCount: 0,
        errorCount: 1
      };
    }
  }

  /**
   * Close the subscription
   */
  async close(): Promise<void> {
    if (this.subscription) {
      await this.subscription.close();
      console.log('Pub/Sub subscription closed');
    }
  }
}

// Singleton instance
export const pubsubService = new PubSubService();
