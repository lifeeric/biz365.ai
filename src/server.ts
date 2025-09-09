import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { pingDb, pool } from './db/pg';
import { router as auth } from './web/auth';
import { router as redirect } from './web/redirect';

const app = express();
const log = pino({ level: 'info' });

app.use(pinoHttp({ logger: log }));
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// CORS (no wildcard with credentials!)
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (env.corsOrigins.includes(origin)) return cb(null, true);
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Health
app.get('/health', async (_req, res) => {
  try { await pingDb(); res.json({ ok: true, version: 'p1', time: new Date().toISOString() }); }
  catch (e) { res.status(500).json({ ok: false, error: String(e) }); }
});

// Core routers
app.use('/auth', auth);
app.use('/', redirect); // /r/:uid lives here

// IMPORTANT: avoid buggy wildcard routes that break path-to-regexp
// Do NOT use '/:*/...' patterns. For catch-alls, use app.all('*', handler) LAST:
app.all('*', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(env.port, () => {
  log.info({ port: env.port, apiUrl: env.apiUrl }, 'API up');
});

// Graceful shutdown (optional)
process.on('SIGTERM', async () => { await pool.end(); process.exit(0); });
