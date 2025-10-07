import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { runtimeEnv } from '../config/runtimeEnv';

export class WebSocketService {
  private io: SocketIOServer;

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      path: '/socket.io',
      cors: {
        origin: runtimeEnv.allowedOrigins || '*',
        methods: ['GET', 'POST'],
        credentials: true
      }
    });

    this.io.on('connection', (socket: Socket) => {
      // Basic heartbeat and room subscription handlers
      socket.on('ping', () => socket.emit('pong'));

      socket.on('subscribe_reviews', (businessId: string) => {
        if (businessId) socket.join(`reviews_${businessId}`);
      });

      socket.on('subscribe_profile', (businessId: string) => {
        if (businessId) socket.join(`profile_${businessId}`);
      });

      socket.on('subscribe_insights', (businessId: string) => {
        if (businessId) socket.join(`insights_${businessId}`);
      });
    });
  }

  // No-op broadcast helpers for forward compatibility
  public broadcastNewReview(_organizationId: string, businessId: string, review: any) {
    this.io.to(`reviews_${businessId}`).emit('new_review', { businessId, review, timestamp: new Date().toISOString() });
  }

  public broadcastReviewUpdate(_organizationId: string, businessId: string, review: any) {
    this.io.to(`reviews_${businessId}`).emit('review_updated', { businessId, review, timestamp: new Date().toISOString() });
  }

  public broadcastReviewResponse(_organizationId: string, businessId: string, reviewId: string, response: any) {
    this.io.to(`reviews_${businessId}`).emit('review_response', { businessId, reviewId, response, timestamp: new Date().toISOString() });
  }

  public broadcastProfileUpdate(_organizationId: string, businessId: string, profile: any) {
    this.io.to(`profile_${businessId}`).emit('profile_updated', { businessId, profile, timestamp: new Date().toISOString() });
  }

  public broadcastInsightsUpdate(_organizationId: string, businessId: string, insights: any) {
    this.io.to(`insights_${businessId}`).emit('insights_updated', { businessId, insights, timestamp: new Date().toISOString() });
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

export const getWebSocketService = (): WebSocketService | null => websocketService;


