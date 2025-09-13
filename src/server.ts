import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { pingDb, pool } from './db/pg';
import { router as auth } from './web/auth';
import { router as redirect } from './web/redirect';
import { smartRedisService } from './services/smart-redis';
import { rateLimiter } from './middleware/rateLimiter';

const app = express();

app.use(pinoHttp());
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Apply rate limiting to all routes
app.use(rateLimiter);

// CORS (no wildcard with credentials!)
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (env.corsOrigins.includes(origin)) return cb(null, true);
    console.warn(`CORS rejected origin: ${origin}. Allowed origins:`, env.corsOrigins);
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  optionsSuccessStatus: 204 // Ensure OPTIONS returns 204
}));

// Health
app.get('/health', async (_req, res) => {
  try { 
    await pingDb(); 
    const redisHealth = await smartRedisService.healthCheck();
    res.json({ 
      ok: true, 
      version: 'p1', 
      time: new Date().toISOString(),
      database: 'healthy',
      redis: redisHealth
    }); 
  }
  catch (e) { res.status(500).json({ ok: false, error: String(e) }); }
});

// Debug endpoint for CORS troubleshooting
app.get('/_debug/cors', (_req, res) => {
  res.json({ 
    corsOrigins: env.corsOrigins,
    timestamp: new Date().toISOString()
  });
});

// Core routers
app.use('/auth', auth);
app.use('/', redirect); // /r/:uid lives here

// IMPORTANT: avoid buggy wildcard routes that break path-to-regexp
// Do NOT use '/:*/...' patterns. For catch-alls, use app.all('*', handler) LAST:
app.all('*', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Initialize Redis connection
smartRedisService.initialize().catch(console.error);

app.listen(env.port, () => {
  console.log(`API up on port ${env.port}, API URL: ${env.apiUrl}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => { 
  await pool.end(); 
  await smartRedisService.disconnect();
  process.exit(0); 
});
