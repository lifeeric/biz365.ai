import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

// Import routes
import campaignRoutes from './routes/campaigns';
import adminRoutes from './routes/admin';
import creditsRoutes from './routes/credits';
import planRoutes from './routes/planRoutes';
import campaignPerformanceRoutes from './routes/campaignPerformanceRoutes';
import segmentsRoutes from './routes/segments';
import eventsRoutes from './routes/events';
import linksRoutes from './routes/links';
import feedbackRoutes from './routes/feedback';
import reviewRoutes from './routes/reviews';
import unsplashRoutes from './routes/unsplash';
import realTimeDataRoutes from './routes/realTimeData';
import customerInsightsRoutes from './routes/customerInsights';
import aovFrequencyRoutes from './routes/aovFrequency';
import customerRoutes from './routes/customers';
import enhancedCreditsRoutes from './routes/credits';
import googleReviewsRoutes from './routes/googleReviews';
import webhookRoutes from './routes/webhooks';

// Import services
import RealtimeSyncService from './services/realtimeSyncService';
import { pubsubService } from './services/pubsubService';

// Import middleware
import { authenticateToken } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';

// Import database
import { sequelize } from './config/database';

class App {
  public app: express.Application;
  public server: any;
  public io: SocketIOServer;
  private realtimeSyncService: RealtimeSyncService;

  constructor() {
    this.app = express();
    this.server = createServer(this.app);
    
    // Initialize Socket.IO
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
      }
    });

    // Initialize real-time sync service
    this.realtimeSyncService = new RealtimeSyncService(this.server);

    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeErrorHandling();
    this.initializeDatabase();
  }

  private initializeMiddleware(): void {
    // Security middleware
    this.app.use(helmet());
    
    // CORS configuration
    this.app.use(cors({
      origin: process.env.FRONTEND_URL || "http://localhost:3000",
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 1000, // limit each IP to 1000 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use(limiter);

    // Body parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use(requestLogger);

    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
      });
    });
  }

  private initializeRoutes(): void {
    // API routes
    this.app.use('/api/campaigns', campaignRoutes);
    this.app.use('/api/admin', adminRoutes);
    this.app.use('/api/credits', creditsRoutes);
    this.app.use('/api/plans', planRoutes);
    this.app.use('/api/analytics', campaignPerformanceRoutes);
    this.app.use('/api/segments', segmentsRoutes);
    this.app.use('/api/events', eventsRoutes);
    this.app.use('/api/links', linksRoutes);
    this.app.use('/api/feedback', feedbackRoutes);
    this.app.use('/api/reviews', reviewRoutes);
    this.app.use('/api/unsplash', unsplashRoutes);
    this.app.use('/api/real-time', realTimeDataRoutes);
    this.app.use('/api/customer-insights', customerInsightsRoutes);
    this.app.use('/api/aov-frequency', aovFrequencyRoutes);
    this.app.use('/api/customers', customerRoutes);
    this.app.use('/api/credits', enhancedCreditsRoutes);
    this.app.use('/api/google-reviews', googleReviewsRoutes);
    this.app.use('/webhooks', webhookRoutes);

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: 'Biz365 Campaign API',
        version: '1.0.0',
        status: 'running',
        endpoints: {
          campaigns: '/api/campaigns',
          admin: '/api/admin',
          plans: '/api/plans',
          segments: '/api/segments',
          events: '/api/events',
          links: '/api/links',
          feedback: '/api/feedback',
          reviews: '/api/reviews',
          unsplash: '/api/unsplash',
          realTime: '/api/real-time',
          customerInsights: '/api/customer-insights',
          aovFrequency: '/api/aov-frequency',
          customers: '/api/customers',
          credits: '/api/credits',
          googleReviews: '/api/google-reviews',
          webhooks: '/webhooks'
        }
      });
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        path: req.originalUrl
      });
    });
  }

  private initializeErrorHandling(): void {
    this.app.use(errorHandler);
  }

  private async initializeDatabase(): Promise<void> {
    try {
      await sequelize.authenticate();
      console.log('Database connection established successfully.');

      // Sync database (in development)
      if (process.env.NODE_ENV === 'development') {
        await sequelize.sync({ alter: true });
        console.log('Database synchronized.');
      }

      // Initialize default data
      await this.initializeDefaultData();

      // Initialize Pub/Sub service for Google Business Profile webhooks
      try {
        await pubsubService.initializeSubscription();
        console.log('Pub/Sub service initialized for Google Business Profile webhooks.');
      } catch (error: any) {
        console.warn('Failed to initialize Pub/Sub service:', error.message);
        console.log('Continuing without Pub/Sub service...');
      }
      
    } catch (error) {
      console.error('Unable to connect to the database:', error);
      process.exit(1);
    }
  }

  private async initializeDefaultData(): Promise<void> {
    try {
      // Initialize default customer segments for all organizations
      const Organization = (global as any).Organization;
      const CustomerSegment = (global as any).CustomerSegment;
      
      const organizations = await Organization.findAll();
      
      for (const org of organizations) {
        await this.initializeOrganizationDefaults(org.id);
      }
      
      console.log('Default data initialized successfully.');
    } catch (error) {
      console.error('Error initializing default data:', error);
    }
  }

  private async initializeOrganizationDefaults(organizationId: string): Promise<void> {
    try {
      const customerSegmentationService = await import('./services/customerSegmentationService');
      await customerSegmentationService.default.initializeDefaultSegments(organizationId);
      
      console.log(`Default segments initialized for organization ${organizationId}`);
    } catch (error) {
      console.error(`Error initializing defaults for organization ${organizationId}:`, error);
    }
  }

  // Public method to get real-time sync service
  public getRealtimeSyncService(): RealtimeSyncService {
    return this.realtimeSyncService;
  }

  // Graceful shutdown
  public async shutdown(): Promise<void> {
    try {
      console.log('Shutting down application...');
      
      // Close database connection
      await sequelize.close();
      console.log('Database connection closed.');
      
      // Shutdown real-time sync service
      await this.realtimeSyncService.shutdown();
      console.log('Real-time sync service shutdown.');

      // Shutdown Pub/Sub service
      await pubsubService.close();
      console.log('Pub/Sub service shutdown.');
      
      // Close HTTP server
      this.server.close(() => {
        console.log('HTTP server closed.');
        process.exit(0);
      });
      
    } catch (error) {
      console.error('Error during shutdown:', error);
      process.exit(1);
    }
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  if (app) {
    await app.shutdown();
  }
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  if (app) {
    await app.shutdown();
  }
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

const app = new App();
export default app;
