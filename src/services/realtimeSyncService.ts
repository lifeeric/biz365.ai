import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { v4 as uuidv4 } from 'uuid';
import { createClient, RedisClientType } from 'redis';

export interface SyncEvent {
  id: string;
  type: 'event_created' | 'event_updated' | 'event_deleted' | 'template_created' | 'template_updated' | 'template_deleted' | 'campaign_published' | 'credits_updated';
  organizationId: string;
  userId?: string;
  data: any;
  timestamp: Date;
  propagated: boolean;
}

export interface UserSession {
  userId: string;
  organizationId: string;
  socketId: string;
  isAdmin: boolean;
  connectedAt: Date;
  lastActivity: Date;
}

export class RealtimeSyncService {
  private io: SocketIOServer;
  private redis: RedisClientType;
  private userSessions: Map<string, UserSession> = new Map();
  private adminSessions: Map<string, UserSession> = new Map();

  constructor(httpServer: HTTPServer) {
    // Initialize Socket.IO
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
      },
      path: '/socket.io'
    });

    // Initialize Redis for pub/sub
    this.redis = createClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      },
      password: process.env.REDIS_PASSWORD,
      database: parseInt(process.env.REDIS_DB || '0')
    });

    this.setupSocketHandlers();
    this.setupRedisSubscriptions().catch(console.error);
  }

  // =====================================================
  // SOCKET.IO SETUP
  // =====================================================

  private setupSocketHandlers(): void {
    this.io.on('connection', (socket) => {
      console.log(`User connected: ${socket.id}`);

      // Handle user authentication and session setup
      socket.on('authenticate', async (data: { userId: string; organizationId: string; isAdmin: boolean; token: string }) => {
        try {
          // Verify token (simplified - in real app, verify JWT)
          if (!this.verifyToken(data.token)) {
            socket.emit('auth_error', { message: 'Invalid token' });
            return;
          }

          const userSession: UserSession = {
            userId: data.userId,
            organizationId: data.organizationId,
            socketId: socket.id,
            isAdmin: data.isAdmin,
            connectedAt: new Date(),
            lastActivity: new Date()
          };

          // Store session
          this.userSessions.set(socket.id, userSession);
          
          if (data.isAdmin) {
            this.adminSessions.set(data.userId, userSession);
          }

          // Join organization room
          socket.join(`org_${data.organizationId}`);
          
          // Join admin room if admin
          if (data.isAdmin) {
            socket.join('admin_updates');
          }

          socket.emit('authenticated', { 
            message: 'Authentication successful',
            isAdmin: data.isAdmin
          });

          console.log(`User authenticated: ${data.userId} (${data.isAdmin ? 'Admin' : 'User'}) in org ${data.organizationId}`);

        } catch (error) {
          console.error('Authentication error:', error);
          socket.emit('auth_error', { message: 'Authentication failed' });
        }
      });

      // Handle admin data updates
      socket.on('admin_data_update', async (data: { type: string; payload: any }) => {
        try {
          const session = this.userSessions.get(socket.id);
          if (!session || !session.isAdmin) {
            socket.emit('error', { message: 'Unauthorized' });
            return;
          }

          await this.propagateAdminUpdate(session.organizationId, data.type, data.payload);
        } catch (error) {
          console.error('Admin update error:', error);
          socket.emit('error', { message: 'Failed to propagate update' });
        }
      });

      // Handle activity tracking
      socket.on('activity', () => {
        const session = this.userSessions.get(socket.id);
        if (session) {
          session.lastActivity = new Date();
        }
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        this.cleanupSession(socket.id);
      });

      // Handle errors
      socket.on('error', (error) => {
        console.error('Socket error:', error);
      });
    });
  }

  // =====================================================
  // REDIS PUB/SUB SETUP
  // =====================================================

  private async setupRedisSubscriptions(): Promise<void> {
    // Connect to Redis
    await this.redis.connect();
    
    // Subscribe to campaign updates
    await this.redis.subscribe(['campaign_updates', 'admin_updates', 'credit_updates'], (message, channel) => {
      // Handle subscription messages
    });
    
    this.redis.on('message', (channel, message) => {
      try {
        const data = JSON.parse(message);
        this.handleRedisMessage(channel, data);
      } catch (error) {
        console.error('Error parsing Redis message:', error);
      }
    });
  }

  private handleRedisMessage(channel: string, data: any): void {
    switch (channel) {
      case 'campaign_updates':
        this.broadcastCampaignUpdate(data);
        break;
      case 'admin_updates':
        this.broadcastAdminUpdate(data);
        break;
      case 'credit_updates':
        this.broadcastCreditUpdate(data);
        break;
    }
  }

  // =====================================================
  // PROPAGATION METHODS
  // =====================================================

  // Propagate admin updates to all users in organization
  async propagateAdminUpdate(organizationId: string, type: string, payload: any): Promise<void> {
    try {
      const syncEvent: SyncEvent = {
        id: uuidv4(),
        type: type as any,
        organizationId,
        data: payload,
        timestamp: new Date(),
        propagated: false
      };

      // Store event in Redis for persistence
      await this.redis.lPush(`sync_events_${organizationId}`, JSON.stringify(syncEvent));
      await this.redis.expire(`sync_events_${organizationId}`, 86400); // 24 hours

      // Broadcast to organization
      this.io.to(`org_${organizationId}`).emit('admin_update', {
        type,
        payload,
        timestamp: syncEvent.timestamp,
        id: syncEvent.id
      });

      // Publish to Redis for other server instances
      await this.redis.publish('admin_updates', JSON.stringify({
        organizationId,
        type,
        payload,
        timestamp: syncEvent.timestamp
      }));

      console.log(`Admin update propagated: ${type} to org ${organizationId}`);

    } catch (error) {
      console.error('Error propagating admin update:', error);
    }
  }

  // Broadcast campaign updates
  async broadcastCampaignUpdate(data: { organizationId: string; campaignId: string; type: string; payload: any }): Promise<void> {
    try {
      this.io.to(`org_${data.organizationId}`).emit('campaign_update', {
        campaignId: data.campaignId,
        type: data.type,
        payload: data.payload,
        timestamp: new Date()
      });

      console.log(`Campaign update broadcasted: ${data.type} for campaign ${data.campaignId}`);
    } catch (error) {
      console.error('Error broadcasting campaign update:', error);
    }
  }

  // Broadcast admin updates
  private broadcastAdminUpdate(data: any): void {
    this.io.to(`org_${data.organizationId}`).emit('admin_update', {
      type: data.type,
      payload: data.payload,
      timestamp: data.timestamp
    });
  }

  // Broadcast credit updates
  private broadcastCreditUpdate(data: any): void {
    this.io.to(`org_${data.organizationId}`).emit('credit_update', {
      userId: data.userId,
      type: data.type,
      payload: data.payload,
      timestamp: new Date()
    });
  }

  // =====================================================
  // SPECIFIC PROPAGATION METHODS
  // =====================================================

  // Propagate event creation/update/deletion
  async propagateEventChange(organizationId: string, eventType: 'created' | 'updated' | 'deleted', eventData: any): Promise<void> {
    await this.propagateAdminUpdate(organizationId, `event_${eventType}`, eventData);
  }

  // Propagate template creation/update/deletion
  async propagateTemplateChange(organizationId: string, templateType: 'created' | 'updated' | 'deleted', templateData: any): Promise<void> {
    await this.propagateAdminUpdate(organizationId, `template_${templateType}`, templateData);
  }

  // Propagate campaign publication
  async propagateCampaignPublication(organizationId: string, campaignData: any): Promise<void> {
    await this.propagateAdminUpdate(organizationId, 'campaign_published', campaignData);
    
    // Also broadcast via Redis
    await this.redis.publish('campaign_updates', JSON.stringify({
      organizationId,
      campaignId: campaignData.id,
      type: 'published',
      payload: campaignData
    }));
  }

  // Propagate credit updates
  async propagateCreditUpdate(organizationId: string, userId: string, creditData: any): Promise<void> {
    await this.redis.publish('credit_updates', JSON.stringify({
      organizationId,
      userId,
      type: 'updated',
      payload: creditData
    }));
  }

  // =====================================================
  // SESSION MANAGEMENT
  // =====================================================

  private cleanupSession(socketId: string): void {
    const session = this.userSessions.get(socketId);
    if (session) {
      this.userSessions.delete(socketId);
      
      if (session.isAdmin) {
        this.adminSessions.delete(session.userId);
      }
    }
  }

  // Get active sessions for organization
  getOrganizationSessions(organizationId: string): UserSession[] {
    return Array.from(this.userSessions.values()).filter(
      session => session.organizationId === organizationId
    );
  }

  // Get admin sessions
  getAdminSessions(): UserSession[] {
    return Array.from(this.adminSessions.values());
  }

  // =====================================================
  // UTILITY METHODS
  // =====================================================

  private verifyToken(token: string): boolean {
    // Simplified token verification
    // In real app, verify JWT token
    return Boolean(token && token.length > 10);
  }

  // Get sync events for organization
  async getSyncEvents(organizationId: string, limit: number = 50): Promise<SyncEvent[]> {
    try {
      const events = await this.redis.lRange(`sync_events_${organizationId}`, 0, limit - 1);
      return events.map(event => JSON.parse(event));
    } catch (error) {
      console.error('Error getting sync events:', error);
      return [];
    }
  }

  // Clear old sync events
  async clearOldSyncEvents(organizationId: string, olderThanHours: number = 24): Promise<void> {
    try {
      // This would typically implement logic to remove old events
      // For now, Redis expiration handles this
      console.log(`Clearing sync events older than ${olderThanHours} hours for org ${organizationId}`);
    } catch (error) {
      console.error('Error clearing old sync events:', error);
    }
  }

  // =====================================================
  // HEALTH CHECK
  // =====================================================

  getHealthStatus(): any {
    return {
      connectedUsers: this.userSessions.size,
      connectedAdmins: this.adminSessions.size,
      isRedisConnected: this.redis.isReady,
      uptime: process.uptime()
    };
  }

  // =====================================================
  // GRACEFUL SHUTDOWN
  // =====================================================

  async shutdown(): Promise<void> {
    try {
      console.log('Shutting down RealtimeSyncService...');
      
      // Close Socket.IO server
      this.io.close();
      
      // Close Redis connection
      this.redis.disconnect();
      
      console.log('RealtimeSyncService shutdown complete');
    } catch (error) {
      console.error('Error during shutdown:', error);
    }
  }
}

export default RealtimeSyncService;
