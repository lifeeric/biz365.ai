import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { runtimeEnv } from './config/runtimeEnv';
import { pingDb, pool } from './db/pg';
import { query } from './db/database';
import { authenticateToken } from './middleware/auth';
import app from './app';
import oauthGoogleRoutes from './routes/oauthGoogle';
import authRoutes from './routes/auth';
import profileRoutes from './routes/profile';
import onboardingRoutes from './routes/onboarding';
import onboardingTestRoutes from './routes/onboarding-test';
import onboardingMultiUserRoutes from './routes/onboarding-multi-user';
import onboardingMultiRoutes from './routes/onboarding-multi';
import onboardingPublicRoutes from './routes/onboarding-public';
import demoRoutes from './routes/demo';
import reviewsRoutes from './routes/reviews';
import posRoutes from './routes/pos';
import nfcRoutes from './routes/nfc';
import biztagRoutes from './routes/biztag';
import billingRoutes from './routes/billing';
import paymentsRoutes from './routes/payments';
import googleBusinessRoutes from './routes/googleBusiness';
import businessSearchRoutes from './routes/businessSearch';
import googlePlacesRoutes from './routes/googlePlaces';
import googlePlacesProxyRoutes from './routes/googlePlacesProxy';
import webhookRoutes from './routes/webhooks';
import businessRoutes from './routes/businesses';
import reviewRoutes from './routes/reviews';
import reputationRoutes from './routes/reputation';
import customersRoutes from './routes/customers';
import customerInsightsRoutes from './routes/customerInsights';
import posImportRoutes from './routes/pos-import';
import campaignRoutes from './routes/campaigns';
import festivalCampaignRoutes from './routes/festivalCampaigns';
import mybusinessRoutes from './routes/mybusiness';
import autoCampaignRoutes from './routes/autoCampaigns';
import loyaltyRoutes from './routes/loyalty';
import emailRoutes from './routes/email';
import userRoutes from './routes/users';
import qrCodeRoutes from './routes/qr-codes';
import unsplashRoutes from './routes/unsplash';
import BirthdayAnniversaryAutoCampaignService from './services/birthdayAnniversaryAutoCampaignService';
import RealtimeLoyaltySyncService from './services/realtimeLoyaltySyncService';
import { router as jwtOAuth } from './web/jwtOAuth'; // NEW: JWT-based OAuth
import { router as redirect } from './web/redirect';
import { initializeRedis, disconnectRedis } from './lib/redis';
import JWTOAuthStateManager from './middleware/jwtOAuthStateManager';
import { runMigrations } from './lib/runMigrations';

const server = createServer(app);

// Trust proxy for proper IP detection
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      fontSrc: ["'self'", "https:", "data:"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
      imgSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "https:", "'unsafe-inline'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginOpenerPolicy: { policy: "same-origin" },
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// CORS configuration
app.use(cors({
  origin: runtimeEnv.allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parsing middleware
app.use(cookieParser());

// Logging middleware
app.use(pinoHttp({
  level: env.nodeEnv === 'production' ? 'info' : 'debug',
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    censor: '[REDACTED]'
  }
}));

// Initialize JWT OAuth state manager
JWTOAuthStateManager.ensureTableExists().catch(console.error);

// Health check endpoint - must be registered before any middleware
app.get('/health', async (req, res) => {
  try {
    await pingDb();
    res.json({
      ok: true,
      version: 'jwt-stateless-auth',
      time: new Date().toISOString(),
      database: 'healthy',
      redis: 'disabled'
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// OAuth Routes
app.use('/oauth', oauthGoogleRoutes);

// Direct auth route for frontend compatibility
app.get('/auth/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.userId;
    
    const result = await query(`
      SELECT 
        u.id, u.email, u.name, u.google_id, u.organization_id,
        u.email_verified, u.created_at, u.updated_at,
        o.name as organization_name
      FROM app.users u
      LEFT JOIN app.organizations o ON u.organization_id = o.id
      WHERE u.id = $1
    `, [userId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }
    
    const user = result.rows[0];
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        googleId: user.google_id,
        organizationId: user.organization_id,
        organizationName: user.organization_name,
        emailVerified: user.email_verified,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      }
    });
  } catch (error) {
    console.error('❌ Error fetching user info:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user info'
    });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/onboarding-test', onboardingTestRoutes);
app.use('/api/onboarding-multi-user', onboardingMultiUserRoutes);
app.use('/api/onboarding-multi', onboardingMultiRoutes);
app.use('/api/onboarding-public', onboardingPublicRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/pos', posRoutes);
app.use('/api/nfc', nfcRoutes);
app.use('/api/biztag', biztagRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/google-business', googleBusinessRoutes);
app.use('/api/business-search', businessSearchRoutes);
app.use('/api/google-places', googlePlacesRoutes);
app.use('/api/google-places-proxy', googlePlacesProxyRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/reputation', reputationRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/customer-insights', customerInsightsRoutes);
app.use('/api/pos-import', posImportRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/festival-campaigns', festivalCampaignRoutes);
app.use('/api/auto-campaigns', autoCampaignRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/users', userRoutes);
app.use('/api/qr-codes', qrCodeRoutes);
app.use('/api/unsplash', unsplashRoutes);
app.use('/api/mybusiness', mybusinessRoutes);
app.use('/api/autocampaigns', autoCampaignRoutes);
app.use('/api/loyalty', loyaltyRoutes);

// Web Routes
app.use('/oauth', jwtOAuth); // NEW: JWT-based OAuth instead of Redis sessions
app.use('/redirect', redirect);

// Debug endpoint for CORS troubleshooting
app.get('/debug/cors', (req, res) => {
  res.json({
    origin: req.get('Origin'),
    referer: req.get('Referer'),
    host: req.get('Host'),
    userAgent: req.get('User-Agent'),
    cookies: req.cookies,
    headers: req.headers
  });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server with migrations
const PORT = env.port || 3000;

async function startServer() {
  try {
    // Run database migrations FIRST
    console.log('🗄️  Initializing database...');
    await runMigrations();
    console.log('✅ Database ready');

    // Start HTTP server
    server.listen(PORT, async () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Environment: ${env.nodeEnv}`);
      console.log(`🔐 Auth Method: JWT Stateless (httpOnly cookies)`);
      console.log(`🌐 CORS Origins: ${runtimeEnv.allowedOrigins.join(', ')}`);
      console.log(`🍪 Cookie Domain: ${runtimeEnv.cookieDomain}`);

      // Initialize Redis
      await initializeRedis();

      // Start real-time loyalty sync service
      RealtimeLoyaltySyncService.start();

      // Start Birthday & Anniversary AutoCampaign Service
      const birthdayAnniversaryService = BirthdayAnniversaryAutoCampaignService.getInstance();
      birthdayAnniversaryService.start();
    });
  } catch (error) {
    console.error('❌ Server startup failed:', error);
    console.error('❌ Cannot start server without database');
    process.exit(1);
  }
}

// Start the server
startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  
  // Stop loyalty sync service
  RealtimeLoyaltySyncService.stop();
  
  // Stop Birthday & Anniversary AutoCampaign Service
  const birthdayAnniversaryService = BirthdayAnniversaryAutoCampaignService.getInstance();
  birthdayAnniversaryService.stop();
  
  // Disconnect Redis
  await disconnectRedis();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  
  // Stop loyalty sync service
  RealtimeLoyaltySyncService.stop();
  
  // Stop Birthday & Anniversary AutoCampaign Service
  const birthdayAnniversaryService = BirthdayAnniversaryAutoCampaignService.getInstance();
  birthdayAnniversaryService.stop();
  
  // Disconnect Redis
  await disconnectRedis();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default app;