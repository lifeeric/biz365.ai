import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

const app = express();

// Trust proxy (for production behind reverse proxy)
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : 0);

// Health check route - MUST be before other middleware
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// CORS configuration
const corsOptions = {
  origin: [
    'https://biz365.ai',
    'https://app.biz365.ai',
    'https://admin.biz365.ai',
    'https://get.biz365.ai'
  ],
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie']
};

app.use(cors(corsOptions));

// Cookie parser middleware
app.use(cookieParser());

// JSON body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path} - ${req.ip}`);
  next();
});

export default app;