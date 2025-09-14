# 🔍 COMPREHENSIVE BACKEND ANALYSIS

## 📋 **EXECUTIVE SUMMARY**

The Biz365 Backend is a **production-ready Node.js API** built with TypeScript, Express, PostgreSQL, and Redis. It's designed for a multi-tenant SaaS platform with comprehensive authentication, NFC management, and analytics capabilities.

---

## 🏗️ **ARCHITECTURE OVERVIEW**

### **Core Technologies**
- **Runtime**: Node.js 20+ (Alpine Linux)
- **Language**: TypeScript with strict compilation
- **Framework**: Express.js with middleware stack
- **Database**: PostgreSQL with connection pooling
- **Cache**: Redis with smart fallback system
- **Authentication**: JWT with HttpOnly cookies
- **Email**: Nodemailer with SMTP (Gmail Workspace)
- **Security**: Helmet, CORS, Rate limiting, Input validation

### **Deployment Architecture**
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend Apps │    │   Backend API   │    │   Database      │
│                 │    │                 │    │                 │
│ • app.biz365.ai │───▶│ api.biz365.ai   │───▶│ PostgreSQL      │
│ • admin.biz365.ai│    │ Port: 3000      │    │ biz365 database │
│ • biz365.ai     │    │ Docker Container│    │ biz365_user     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │      Redis      │
                       │ Cache & Sessions│
                       │ Rate Limiting   │
                       └─────────────────┘
```

---

## 🔧 **CONFIGURATION & ENVIRONMENT**

### **Environment Variables (Production)**
```env
# Core Configuration
NODE_ENV=production
PORT=3000
BASE_DOMAIN=biz365.ai

# Database (External PostgreSQL)
DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365
PGHOST=89.117.75.191
PGPORT=5432
PGDATABASE=biz365
PGUSER=biz365_user
PGPASSWORD=asdfghjkl

# Redis (Internal Coolify)
REDIS_URL=redis://redis:6379
REDIS_PASSWORD=${REDIS_PASSWORD}

# JWT Security
JWT_SECRET=315d9888830a05e474b5fc657b0c96cb5b7e8130f84dbf5c4ab550a938ac1e8af7be0f301f82a07ac720420875b7b979e8e0d62
JWT_COOKIE_NAME=bz_sess
JWT_EXPIRES_IN=7d

# SMTP Email (Google Workspace)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=dev@biz365.ai
SMTP_PASS=pyzituzkmowryxls
EMAIL_ENABLED=true

# CORS Origins
FRONTEND_ORIGINS=https://biz365.ai,https://app.biz365.ai,https://admin.biz365.ai,https://get.biz365.ai

# OAuth (Google & Apple)
GOOGLE_CLIENT_ID=837428872880-5kslhpqp6uqb8hml51aatvrfapqr21a2.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
```

---

## 🗄️ **DATABASE SCHEMA**

### **Core Tables**
```sql
-- Organizations (Multi-tenant)
app.organizations (id, name, is_demo, created_at, updated_at, deleted_at)

-- Users & Authentication
app.users (id, email, password_hash, first_name, last_name, 
          organization_id, role, is_active, onboarding_completed, 
          last_login, created_at, updated_at)

-- NFC Tags & Management
app.nfc_tags (id, uid, target_url, organization_id, is_active, 
             last_provisioned_at, created_at, updated_at)

-- Customer Management
app.customers (id, name, email, phone, organization_id, 
              created_at, updated_at)

-- Analytics & Events
app.analytics_events (id, event_type, event_data, organization_id, 
                     user_id, created_at)

-- OAuth Integration
app.oauth_accounts (id, user_id, provider, provider_id, 
                   access_token, refresh_token, expires_at, created_at)
```

### **Key Features**
- **Multi-tenant**: Organization-based data isolation
- **UUID Primary Keys**: All tables use UUID for security
- **Soft Deletes**: `deleted_at` timestamps for data retention
- **Audit Trail**: `created_at`, `updated_at` on all tables
- **Triggers**: Automatic `updated_at` maintenance

---

## 🔐 **AUTHENTICATION SYSTEM**

### **JWT Authentication**
```typescript
// Cookie Configuration
{
  httpOnly: true,           // XSS protection
  secure: true,            // HTTPS only
  sameSite: 'none',       // Cross-origin support
  domain: '.biz365.ai',   // Subdomain sharing
  path: '/',
  maxAge: 7*24*3600*1000  // 7 days
}
```

### **Authentication Flow**
1. **OTP-Based Signup**: Email verification with rate limiting
2. **JWT Token**: Signed with secret, stored in HttpOnly cookie
3. **OAuth Integration**: Google & Apple OAuth callbacks
4. **Session Management**: Redis-backed session storage
5. **Rate Limiting**: Per-email and per-IP OTP limits

### **Rate Limiting**
```typescript
// OTP Rate Limits
OTP_RATE_PER_EMAIL_PER_15M=5    // 5 OTPs per email per 15min
OTP_RATE_PER_IP_PER_15M=20      // 20 OTPs per IP per 15min
```

---

## 📧 **EMAIL SYSTEM**

### **SMTP Configuration**
- **Provider**: Google Workspace (smtp.gmail.com:587)
- **Authentication**: App-specific password
- **Security**: TLS encryption
- **Templates**: HTML + text fallback

### **OTP Email Template**
```html
<!DOCTYPE html>
<html>
<head>
    <title>BIZ365 OTP Verification</title>
    <style>
        /* Professional styling with gold theme */
        .header { background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%); }
        .otp-code { font-size: 28px; letter-spacing: 6px; font-weight: 700; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>BIZ365</h1>
        </div>
        <div class="content">
            <h2>Your verification code</h2>
            <div class="otp-code">123456</div>
            <p>This code expires in 10 minutes.</p>
        </div>
    </div>
</body>
</html>
```

---

## 🌐 **API ENDPOINTS**

### **Authentication Routes** (`/auth`)
```typescript
POST /auth/request-otp      // Request OTP for signup/login
POST /auth/verify-otp       // Verify OTP and create session
POST /auth/signup           // Backward-compatible alias
POST /auth/logout           // Clear session cookie
GET  /auth/me              // Get current user info
```

### **OAuth Routes** (`/oauth`)
```typescript
GET  /oauth/google/callback    // Google OAuth callback
GET  /oauth/apple/callback     // Apple OAuth callback
```

### **Redirect Routes** (`/`)
```typescript
GET  /r/:uid                   // NFC tag redirect
GET  /health                   // Health check
GET  /_debug/cors              // CORS debugging
GET  /_debug/headers           // Request headers
GET  /_debug/email             // Email testing
```

---

## 🛡️ **SECURITY FEATURES**

### **CORS Protection**
```typescript
// Allowed Origins
FRONTEND_ORIGINS=[
  'https://biz365.ai',
  'https://app.biz365.ai', 
  'https://admin.biz365.ai',
  'https://get.biz365.ai'
]

// CORS Configuration
{
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    const ok = env.corsOrigins.includes(origin);
    return cb(ok ? null : new Error(`Not allowed by CORS: ${origin}`));
  },
  credentials: true,
  optionsSuccessStatus: 204
}
```

### **Security Headers (Helmet)**
- **Content Security Policy**: Prevents XSS
- **X-Frame-Options**: Prevents clickjacking
- **X-Content-Type-Options**: Prevents MIME sniffing
- **Strict-Transport-Security**: Enforces HTTPS
- **Referrer-Policy**: Controls referrer information

### **Rate Limiting**
```typescript
// Express Rate Limit
{
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 1000,                 // 1000 requests per window
  standardHeaders: true,     // Rate limit info in headers
  legacyHeaders: false
}
```

---

## 🐳 **DOCKER CONFIGURATION**

### **Multi-Stage Dockerfile**
```dockerfile
# Stage 1: Dependencies
FROM node:20-alpine AS deps
RUN npm ci

# Stage 2: Build
FROM node:20-alpine AS build  
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Stage 3: Runtime
FROM node:20-alpine AS runtime
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/scripts ./scripts
RUN npm prune --omit=dev
EXPOSE 3000
CMD ["./scripts/start.sh"]
```

### **Docker Compose**
```yaml
services:
  backend-api:
    build: { context: ., dockerfile: Dockerfile }
    environment: [NODE_ENV=production, PORT=3000, ...]
    ports: ["3000:3000"]
    depends_on: [redis]
    healthcheck:
      test: ["CMD-SHELL", "node -e \"fetch('http://localhost:3000/health')\""]
      interval: 10s
      timeout: 5s
      retries: 12
    
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes", "--requirepass", "${REDIS_PASSWORD}"]
    volumes: [redis_data:/data]
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "PING"]
```

---

## 📊 **MONITORING & LOGGING**

### **Health Checks**
```typescript
GET /health
{
  "ok": true,
  "version": "p1",
  "time": "2025-09-14T02:01:14.805Z",
  "database": "healthy",
  "redis": "connected"
}
```

### **Logging (Pino)**
- **HTTP Requests**: Structured logging with Pino HTTP
- **Error Tracking**: Detailed error logging with stack traces
- **Performance**: Request timing and response codes
- **Debug Info**: CORS, database connections, email status

### **Debug Endpoints**
- `/_debug/cors` - CORS configuration and origins
- `/_debug/headers` - Request headers and environment
- `/_debug/email` - Email system testing

---

## 🚀 **DEPLOYMENT STATUS**

### **Current Status** ✅
- **Backend Running**: Successfully deployed on Coolify
- **Database Connected**: External PostgreSQL (89.117.75.191:5432)
- **Redis Connected**: Internal Redis service
- **Health Check**: Passing (200 OK)
- **CORS Configured**: All frontend origins allowed
- **Email System**: SMTP configured with Gmail Workspace

### **Environment Issues** ⚠️
- **API URL**: Shows `undefined.biz365.ai` (needs `PUBLIC_API_URL`)
- **Connection Pool**: Shows `undefined` values (needs `PGHOST`, etc.)
- **Migrations**: Disabled (database pre-configured with SQL)

### **Recent Fixes Applied** ✅
1. **Fixed .dockerignore**: Removed `Dockerfile` from exclusions
2. **Added Environment Variables**: `PUBLIC_API_URL`, subdomain configs
3. **Disabled Migrations**: Database already configured
4. **Enhanced CORS**: Preflight handling and logging
5. **OTP Email System**: Full HTML template with rate limiting

---

## 📋 **NEXT STEPS**

### **Immediate Actions**
1. **Add Missing Environment Variables to Coolify**:
   ```
   PGHOST=89.117.75.191
   PGPORT=5432
   PGDATABASE=biz365
   PGUSER=biz365_user
   PGPASSWORD=asdfghjkl
   BASE_DOMAIN=biz365.ai
   ```

2. **Redeploy Backend**: Should fix API URL and connection pool issues

### **Testing Checklist**
- [ ] API URL shows `https://api.biz365.ai`
- [ ] Database connection pool shows proper values
- [ ] Health endpoint responds correctly
- [ ] OTP email system works
- [ ] OAuth callbacks function
- [ ] CORS preflight requests succeed

---

## 🔗 **RELATED SYSTEMS**

### **Frontend Applications**
- **User Dashboard**: `app.biz365.ai` (React/Vite)
- **Admin Dashboard**: `admin.biz365.ai` (React/Vite)  
- **Landing Page**: `biz365.ai` (React/Vite)

### **External Services**
- **PostgreSQL**: External database server
- **Redis**: Internal Coolify service
- **SMTP**: Google Workspace
- **OAuth**: Google & Apple providers

---

## 📚 **DOCUMENTATION FILES**

- `README.md` - Main documentation
- `DEPLOYMENT_GUIDE.md` - Coolify deployment guide
- `DATABASE_CONFIG.md` - Database configuration
- `BACKEND_ANALYSIS.md` - This analysis document

---

**Built with ❤️ for Biz365 - Production Ready Backend API**
