import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import passport from 'passport';
import session from 'express-session';
import RedisStore from 'connect-redis';
import { createClient } from 'redis';
import { env } from './config/env';
import { runtimeEnv } from './config/runtimeEnv';
import { pingDb, pool } from './db/pg';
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
import festivalCampaignRoutes from './routes/festivalCampaigns'; // NEW: Festival Integration
import autoCampaignRoutes from './routes/autoCampaigns';
import emailRoutes from './routes/email';
import userRoutes from './routes/users';
import qrCodeRoutes from './routes/qr-codes';
import unsplashRoutes from './routes/unsplash';
import realTimeDataRoutes from './routes/realTimeData';
// import customerSegmentationRoutes from './routes/customerSegmentation';
import { router as oauth } from './web/oauth';
import { router as redirect } from './web/redirect';
import { oauthHealth } from './routes/oauthHealth';
import refreshTokenRoutes from './routes/refreshToken';
// import { smartRedisService } from './services/smart-redis'; // DISABLED: Redis client causing WRONGPASS errors
import { rateLimiter } from './middleware/rateLimiter';
import membershipRoutes from './routes/membership';
import whatsappChatRoutes from './routes/whatsappChat';
import magicQrRoutes from './routes/magicQr';
import integratedServicesRoutes from './routes/integratedServices';
import loyaltyRoutes from './routes/loyalty';
import adminRoutes from './routes/admin';
import superAdminRoutes from './routes/superAdmin';
import { sendMail, isMailEnabled } from './services/mailer';
import { otpEmailTemplate } from './services/templates/otpEmail';
// import { initializeWebSocket } from './services/websocketService';
import './strategies/passport'; // Initialize Passport strategies
import { initializeWebSocket } from './services/websocketService';

const app = express();

// Trust proxy for cookies behind CF/Nginx
// Trust proxy configuration from runtime environment
app.set('trust proxy', runtimeEnv.trustProxy);

// Basic middleware required for OAuth (must come before CORS)
app.use(pinoHttp());
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Initialize Redis client for session storage
const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  password: process.env.REDIS_PASSWORD || undefined,
  socket: {
    reconnectStrategy: (retries) => Math.min(retries * 50, 500)
  }
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

redisClient.on('connect', () => {
  console.log('✅ Redis client connected for sessions');
});

redisClient.on('error', (err) => {
  console.error('❌ Redis client error:', err);
});

redisClient.on('ready', () => {
  console.log('✅ Redis client ready for sessions');
});

redisClient.connect().catch((err) => {
  console.error('❌ Redis connection failed:', err);
});

// Session configuration for OAuth - using Redis store for production
const sessionStore = env.nodeEnv === 'production' 
  ? new (RedisStore as any)({
      client: redisClient,
      prefix: 'biz365:sess:',
      ttl: 86400, // 24 hours in seconds
      logErrors: true,
      disableTouch: false
    })
  : undefined; // Use memory store in development

// Enhanced session configuration for better OAuth compatibility
app.use(session({
  store: sessionStore,
  secret: env.jwtSecret,
  resave: false,
  saveUninitialized: false, // Only save sessions that are actually used
  rolling: true, // Reset expiration on activity
  cookie: {
    secure: true, // Always secure for OAuth flows
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    sameSite: 'none', // Required for cross-domain OAuth
    domain: env.cookieDomain,
    path: '/'
  },
  name: 'biz365.session' // Custom session name to avoid conflicts
}));

// Test session middleware
app.get('/test-session', (req, res) => {
  console.log('Session test endpoint called');
  console.log('Session ID:', req.sessionID);
  console.log('Session exists:', !!req.session);
  console.log('Session data:', req.session);
  console.log('Cookies received:', req.cookies);
  console.log('Headers:', {
    'user-agent': req.get('User-Agent'),
    'origin': req.get('Origin'),
    'referer': req.get('Referer'),
    'cookie': req.get('Cookie')
  });
  
  // Session should already be initialized by express-session middleware
  if (req.session) {
    (req.session as any).testValue = 'session-working-' + Date.now();
  }
  req.session.save((err) => {
    if (err) {
      console.error('Session save error:', err);
      return res.json({ error: 'Session save failed', details: err.message });
    }
    
    res.json({
      sessionId: req.sessionID,
      sessionExists: !!req.session,
      testValue: (req.session as any).testValue,
      cookies: req.headers.cookie
    });
  });
});

// Enhanced OAuth session debugging endpoint
app.get('/oauth/debug-session', (req, res) => {
  const sessionInfo = {
    sessionId: req.sessionID,
    hasSession: !!req.session,
    sessionKeys: req.session ? Object.keys(req.session) : [],
    oauthState: req.session ? (req.session as any).oauthState : null,
    cookies: req.headers.cookie,
    host: req.headers.host,
    origin: req.headers.origin,
    userAgent: req.get('User-Agent'),
    cookieDomain: env.cookieDomain,
    nodeEnv: env.nodeEnv,
    timestamp: new Date().toISOString()
  };
  
  console.log('[OAuth Debug] Session info:', sessionInfo);
  res.json(sessionInfo);
});

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// CORS logging middleware
app.use((req, _res, next) => {
  // one-time boot log is elsewhere; here we log each preflight for /auth/*
  if (req.method === 'OPTIONS' && req.path.startsWith('/auth')) {
    console.warn('[CORS-OPTIONS]', {
      origin: req.headers.origin,
      path: req.path,
      allowlist: runtimeEnv.allowedOrigins,
    });
  }
  next();
});

// CORS FIRST - before any other middleware
console.log('🌐 CORS Configuration Debug:');
console.log('Allowed origins:', runtimeEnv.allowedOrigins);
console.log('Base domain:', env.baseDomain);

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (mobile apps, etc.)
    if (!origin) {
      return cb(null, true);
    }
    
    // Check if origin is in allowed list
    const isAllowed = runtimeEnv.allowedOrigins.includes(origin);
    if (isAllowed) {
      return cb(null, true);
    }
    
    // For development, allow localhost
    if (runtimeEnv.nodeEnv === 'development' && origin.includes('localhost')) {
      return cb(null, true);
    }
    
    return cb(new Error(`Not allowed by CORS: ${origin}`));
  },
  credentials: true,
  optionsSuccessStatus: 204,
}));

// belt-and-suspenders preflight handler for auth and onboarding
app.options('/auth/*', (req, res) => {
  const origin = String(req.headers.origin || '');
  const ok = runtimeEnv.allowedOrigins.includes(origin);
  if (ok) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie, X-Requested-With',
      'Vary': 'Origin',
    });
    return res.sendStatus(204);
  } else {
    console.warn('[CORS-BLOCKED-OPTIONS]', { origin, allowlist: runtimeEnv.allowedOrigins });
    return res.status(403).send('CORS: origin not allowed');
  }
});

app.options('/onboarding/*', (req, res) => {
  const origin = String(req.headers.origin || '');
  const ok = runtimeEnv.allowedOrigins.includes(origin);
  if (ok) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie, X-Requested-With',
      'Vary': 'Origin',
    });
    return res.sendStatus(204);
  } else {
    console.warn('[CORS-BLOCKED-OPTIONS]', { origin, allowlist: runtimeEnv.allowedOrigins });
    return res.status(403).send('CORS: origin not allowed');
  }
});

// Add CORS handling for all API routes
app.options('/api/*', (req, res) => {
  const origin = String(req.headers.origin || '');
  const ok = runtimeEnv.allowedOrigins.includes(origin);
  if (ok) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie, X-Requested-With',
      'Vary': 'Origin',
    });
    return res.sendStatus(204);
  } else {
    console.warn('[CORS-BLOCKED-API-OPTIONS]', { origin, allowlist: runtimeEnv.allowedOrigins });
    return res.status(403).send('CORS: origin not allowed');
  }
});

// Add CORS handling for OAuth routes
app.options('/oauth/*', (req, res) => {
  const origin = String(req.headers.origin || '');
  const ok = runtimeEnv.allowedOrigins.includes(origin);
  if (ok) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie, X-Requested-With',
      'Vary': 'Origin',
    });
    return res.sendStatus(204);
  } else {
    console.warn('[CORS-BLOCKED-OAUTH-OPTIONS]', { origin, allowlist: runtimeEnv.allowedOrigins });
    return res.status(403).send('CORS: origin not allowed');
  }
});

// OAuth routes AFTER CORS middleware
app.use('/oauth', oauth);

// Apply rate limiting to all routes
app.use(rateLimiter);

// Health
app.get('/health', async (_req, res) => {
  try { 
    await pingDb(); 
    // const redisHealth = await smartRedisService.healthCheck(); // DISABLED: Redis client causing WRONGPASS errors
    res.json({ 
      ok: true, 
      version: 'p4-session-cookie-fix', 
      time: new Date().toISOString(),
      database: 'healthy',
      redis: 'disabled'
    }); 
  }
  catch (e) { res.status(500).json({ ok: false, error: String(e) }); }
});

// Debug endpoint for CORS troubleshooting
app.get('/_debug/cors', (_req, res) => {
  res.json({ 
    corsOrigins: runtimeEnv.allowedOrigins,
    timestamp: new Date().toISOString()
  });
});

// Debug headers endpoint
app.get('/_debug/headers', (req, res) => {
  res.json({
    method: req.method,
    path: req.path,
    origin: req.headers.origin || null,
    corsAllowlist: runtimeEnv.allowedOrigins,
    host: req.headers.host,
    forwardedProto: req.headers['x-forwarded-proto'] || null,
    cookie: req.headers.cookie || null,
  });
});

// OAuth Health endpoints
app.use('/', oauthHealth);

// Debug email endpoint
app.get('/_debug/email', async (req, res) => {
  const to = String(req.query.to || '');
  if (!to) return res.status(400).json({ error: 'Add ?to=email@example.com' });
  const sample = otpEmailTemplate('123456', 10);
  try {
    const r = await sendMail({ to, ...sample });
    res.json({ ok: true, enabled: isMailEnabled(), result: r });
  } catch (e: any) {
    res.status(500).json({ ok: false, enabled: isMailEnabled(), error: e?.message || String(e) });
  }
});

// Core routers
app.use('/auth', authRoutes);
app.use('/api/profile', profileRoutes); // Profile management
app.use('/onboarding', onboardingRoutes);
app.use('/onboarding-test', onboardingTestRoutes); // Test version without auth
app.use('/onboarding-multi-user', onboardingMultiUserRoutes); // Multi-user version (no auth)
app.use('/onboarding-multi', onboardingMultiRoutes); // New authenticated version
app.use('/onboarding-public', onboardingPublicRoutes); // Public version (no auth, email-based)
app.use('/demo', demoRoutes); // Demo management
app.use('/reviews', reviewsRoutes); // Reviews management
app.use('/pos', posRoutes); // POS integration management
app.use('/nfc', nfcRoutes); // NFC tag management
app.use('/api/biztag', biztagRoutes); // BizTag configuration
app.use('/api/billing', billingRoutes); // Billing and subscription management
app.use('/api/payments', paymentsRoutes); // Stripe payment integration
app.use('/api/google-business', googleBusinessRoutes); // Google Business Profile integration
app.use('/api/business', businessSearchRoutes); // Business search using Google Places API
app.use('/api/google-places', googlePlacesRoutes); // Google Places API configuration for client-side
app.use('/api/businesses', businessRoutes); // Multi-business management
app.use('/api/reviews', reviewRoutes); // Reviews management for businesses
app.use('/api/reputation', reputationRoutes); // Real-time reputation data
app.use('/api/customers', customersRoutes); // Customer management
app.use('/api/customer-insights', customerInsightsRoutes); // Customer insights and segmentation
app.use('/api/pos-import', posImportRoutes); // POS customer and transaction import
app.use('/api/campaigns', campaignRoutes); // Campaign management
app.use('/api/festival-campaigns', festivalCampaignRoutes); // Festival integration and campaign scheduling // NEW
app.use('/api/auto-campaigns', autoCampaignRoutes); // Auto campaign management
app.use('/api/email', emailRoutes); // Email service management
app.use('/api/users', userRoutes);
app.use('/api/qr-codes', qrCodeRoutes);
app.use('/api/unsplash', unsplashRoutes); // User management
app.use('/api/google-places', googlePlacesProxyRoutes); // Google Places API proxy for bypassing restrictions
app.use('/api/real-time', realTimeDataRoutes); // Real-time data endpoints
// app.use('/api/customer-segmentation', customerSegmentationRoutes); // Customer segmentation management
app.use('/webhooks', webhookRoutes); // Webhook handlers
app.use('/api/refresh-token', refreshTokenRoutes); // Refresh token management
app.use('/api/membership', membershipRoutes); // Membership management
app.use('/api/whatsapp-chat', whatsappChatRoutes); // WhatsApp Chat management
app.use('/api/magic-qr', magicQrRoutes); // Magic QR management
app.use('/api/integrated', integratedServicesRoutes); // Integrated services dashboard
app.use('/api/loyalty', loyaltyRoutes); // POS-driven loyalty engine
app.use('/api/admin', adminRoutes); // Organization admin routes
app.use('/api/super-admin', superAdminRoutes); // Platform super admin routes
app.use('/', redirect); // /r/:uid lives here

// IMPORTANT: avoid buggy wildcard routes that break path-to-regexp
// Do NOT use '/:*/...' patterns. For catch-alls, use app.all('*', handler) LAST:
app.all('*', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Initialize Redis connection
// smartRedisService.initialize().catch(console.error); // DISABLED: Redis client causing WRONGPASS errors

// Test database connection on startup
async function testDatabaseConnection() {
  console.log("🔍 Testing database connection on startup...");
  console.log("DATABASE_URL:", env.databaseUrl);
  
  try {
    await pingDb();
    console.log("✅ Startup database connection successful!");
    return true;
  } catch (error: any) {
    console.error("❌ Startup database connection failed:");
    console.error("Error message:", error.message);
    console.error("Error code:", error.code);
    console.error("Error detail:", error.detail);
    console.error("Error hint:", error.hint);
    console.error("Full error:", error);
    return false;
  }
}

// Start server with database connection test
async function startServer() {
  const dbConnected = await testDatabaseConnection();
  
  if (!dbConnected) {
    console.log("⚠️  Starting server anyway - database will be tested on each request");
  }

  // Create HTTP server
  const server = createServer(app);
  
  // Initialize WebSocket
  initializeWebSocket(server);
  
  server.listen(env.port, () => {
    console.log(`API up on port ${env.port}, API URL: ${env.apiUrl}`);
    console.info('[BOOT] FRONTEND_ORIGINS allowlist:', runtimeEnv.allowedOrigins);
    console.info('[BOOT] BASE_DOMAIN:', env.baseDomain, 'COOKIE:', env.jwtCookieName);
    console.log(`🗄️  Database Status: ${dbConnected ? 'Connected' : 'Failed - will retry on requests'}`);
    console.log('🔌 WebSocket server initialized');
  });
}

// Initialize OAuth state manager
import OAuthStateManager from './middleware/oauthStateManager';

startServer().then(async () => {
  // Initialize OAuth state manager
  await OAuthStateManager.ensureTableExists();
  console.log('🔐 OAuth state manager initialized');
  
  // Clean up expired states every 5 minutes
  setInterval(async () => {
    try {
      await OAuthStateManager.cleanupExpiredStates();
    } catch (error) {
      console.error('Error cleaning up expired OAuth states:', error);
    }
  }, 5 * 60 * 1000);
}).catch(console.error);

// Graceful shutdown
process.on('SIGTERM', async () => { 
  await pool.end(); 
  // await smartRedisService.disconnect(); // DISABLED: Redis client causing WRONGPASS errors
  process.exit(0); 
});
