import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import Database from './lib/database';
import { health } from './health';

// Import routes
import authRoutes from './routes/auth';
import organizationRoutes from './routes/organizations';
import customerRoutes from './routes/customers';
import nfcRoutes from './routes/nfc';
import analyticsRoutes from './routes/analytics';
import importRoutes from './routes/import';

// Load environment variables
dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// CORS configuration
const allowedOrigins = process.env.FRONTEND_URLS?.split(',') || [
  'https://biz365.ai',           // Landing page
  'https://app.biz365.ai',       // User dashboard
  'https://admin.biz365.ai',     // Admin dashboard
  'https://api.biz365.ai',       // API domain
  'https://get.biz365.ai',       // NFC links
  'http://localhost:5173',       // Landing page dev
  'http://localhost:5174',       // User dashboard dev
  'http://localhost:5175',       // Admin dashboard dev
  'http://localhost:3000',       // Backend dev
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'X-Requested-With'],
  optionsSuccessStatus: 200, // Some legacy browsers choke on 204
}));

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, X-Requested-With');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.status(200).end();
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Health check endpoint
app.get('/health', health);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/nfc', nfcRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/import', importRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Biz365 API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      auth: '/api/auth',
      organizations: '/api/organizations',
      customers: '/api/customers',
      nfc: '/api/nfc',
      analytics: '/api/analytics',
      import: '/api/import',
      health: '/health',
    },
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Global error handler:', err);
  
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'CORS policy violation' });
  }
  
  return res.status(500).json({ 
    error: 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { details: err.message })
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  try {
    await Database.close();
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  try {
    await Database.close();
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

// Test database connection on startup
async function testDatabaseConnection() {
  console.log("🔍 Testing database connection on startup...");
  console.log("DATABASE_URL:", process.env.DATABASE_URL);
  console.log("DB_HOST:", process.env.DB_HOST);
  console.log("DB_PORT:", process.env.DB_PORT);
  console.log("DB_NAME:", process.env.DB_NAME);
  console.log("DB_USER:", process.env.DB_USER);
  
  try {
    const Database = (await import('./lib/database')).default;
    await Database.query('SELECT 1 as test');
    console.log("✅ Database connection successful!");
    return true;
  } catch (error: any) {
    console.error("❌ Database connection failed:");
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
  
  app.listen(PORT, HOST, () => {
    console.log(`🚀 Biz365 API server running on http://${HOST}:${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 API Base URL: ${process.env.API_BASE_URL || `http://localhost:${PORT}`}`);
    console.log(`🌐 Allowed Origins: ${allowedOrigins.join(', ')}`);
    console.log(`🗄️  Database Status: ${dbConnected ? 'Connected' : 'Failed - will retry on requests'}`);
  });
}

startServer().catch(console.error);

export default app;
