import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { pool } from '../db/database';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  organizationId?: string;
}

export class WebSocketService {
  private io: SocketIOServer;
  private connectedClients: Map<string, AuthenticatedSocket> = new Map();

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
      }
    });

    this.setupMiddleware();
    this.setupEventHandlers();
  }

  private setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
          return next(new Error('Authentication required'));
        }

        // Verify JWT token (simplified - in production, use proper JWT verification)
        const result = await pool.query(`
          SELECT u.id, u.organization_id, u.email
          FROM app.users u
          JOIN app.google_business_accounts gba ON gba.organization_id = u.organization_id
          WHERE u.id = $1
        `, [token]);

        if (result.rows.length === 0) {
          return next(new Error('Invalid token'));
        }

        const user = result.rows[0];
        socket.userId = user.id;
        socket.organizationId = user.organization_id;
        
        next();
      } catch (error) {
        next(new Error('Authentication failed'));
      }
    });
  }

  private setupEventHandlers() {
    this.io.on('connection', (socket: AuthenticatedSocket) => {
      console.log(`Client connected: ${socket.id} (User: ${socket.userId}, Org: ${socket.organizationId})`);
      
      // Store connected client
      this.connectedClients.set(socket.id, socket);

      // Join organization room for targeted updates
      if (socket.organizationId) {
        socket.join(`org_${socket.organizationId}`);
      }

      // Handle review updates subscription
      socket.on('subscribe_reviews', (businessId: string) => {
        socket.join(`reviews_${businessId}`);
        console.log(`Client ${socket.id} subscribed to reviews for business ${businessId}`);
      });

      // Handle business profile updates subscription
      socket.on('subscribe_profile', (businessId: string) => {
        socket.join(`profile_${businessId}`);
        console.log(`Client ${socket.id} subscribed to profile updates for business ${businessId}`);
      });

      // Handle insights subscription
      socket.on('subscribe_insights', (businessId: string) => {
        socket.join(`insights_${businessId}`);
        console.log(`Client ${socket.id} subscribed to insights for business ${businessId}`);
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);
        this.connectedClients.delete(socket.id);
      });
    });
  }

  // Broadcast new review to all clients subscribed to that business
  public broadcastNewReview(organizationId: string, businessId: string, review: any) {
    this.io.to(`org_${organizationId}`).to(`reviews_${businessId}`).emit('new_review', {
      businessId,
      review,
      timestamp: new Date().toISOString()
    });
  }

  // Broadcast review update to all clients subscribed to that business
  public broadcastReviewUpdate(organizationId: string, businessId: string, review: any) {
    this.io.to(`org_${organizationId}`).to(`reviews_${businessId}`).emit('review_updated', {
      businessId,
      review,
      timestamp: new Date().toISOString()
    });
  }

  // Broadcast review response to all clients subscribed to that business
  public broadcastReviewResponse(organizationId: string, businessId: string, reviewId: string, response: any) {
    this.io.to(`org_${organizationId}`).to(`reviews_${businessId}`).emit('review_response', {
      businessId,
      reviewId,
      response,
      timestamp: new Date().toISOString()
    });
  }

  // Broadcast business profile update
  public broadcastProfileUpdate(organizationId: string, businessId: string, profile: any) {
    this.io.to(`org_${organizationId}`).to(`profile_${businessId}`).emit('profile_updated', {
      businessId,
      profile,
      timestamp: new Date().toISOString()
    });
  }

  // Broadcast insights update
  public broadcastInsightsUpdate(organizationId: string, businessId: string, insights: any) {
    this.io.to(`org_${organizationId}`).to(`insights_${businessId}`).emit('insights_updated', {
      businessId,
      insights,
      timestamp: new Date().toISOString()
    });
  }

  // Broadcast analytics update
  public broadcastAnalyticsUpdate(organizationId: string, businessId: string, analytics: any) {
    this.io.to(`org_${organizationId}`).to(`reviews_${businessId}`).emit('analytics_updated', {
      businessId,
      analytics,
      timestamp: new Date().toISOString()
    });
  }

  // Get connected clients count for an organization
  public getConnectedClientsCount(organizationId: string): number {
    return Array.from(this.connectedClients.values())
      .filter(socket => socket.organizationId === organizationId).length;
  }

  // Get all connected clients for an organization
  public getConnectedClients(organizationId: string): AuthenticatedSocket[] {
    return Array.from(this.connectedClients.values())
      .filter(socket => socket.organizationId === organizationId);
  }
}

// Singleton instance
let websocketService: WebSocketService | null = null;

export const initializeWebSocket = (server: HTTPServer): WebSocketService => {
  if (!websocketService) {
    websocketService = new WebSocketService(server);
  }
  return websocketService;
};

export const getWebSocketService = (): WebSocketService | null => {
  return websocketService;
};
