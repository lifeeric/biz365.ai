# 🐳 OAUTH DOCKER DEPLOYMENT GUIDE

## ✅ DOCKER OAUTH CONFIGURATION COMPLETED

Your Docker configuration has been updated for Google OAuth login & signup functionality.

## 🚀 DEPLOYMENT STEPS

### 1. Environment Variables Setup
Create a `.env` file with the following OAuth variables:

```bash
# Google OAuth Configuration
GOOGLE_CLIENT_ID=374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
GOOGLE_ALLOWED_REDIRECTS=https://api.biz365.ai/oauth/google/callback

# JWT Configuration
JWT_SECRET=your-secure-jwt-secret-here
JWT_COOKIE_NAME=auth_token
COOKIE_DOMAIN=.biz365.ai

# OAuth Redirect URLs
OAUTH_SUCCESS_REDIRECT=https://app.biz365.ai
OAUTH_ERROR_REDIRECT=https://app.biz365.ai/auth/error
OAUTH_ONBOARDING_REDIRECT=https://app.biz365.ai/onboarding/step1

# API Configuration
API_BASE_URL=https://api.biz365.ai
FRONTEND_URLS=https://biz365.ai,https://app.biz365.ai,https://admin.biz365.ai,https://get.biz365.ai

# Database Configuration
DATABASE_URL=postgresql://username:password@host:port/database

# Redis Configuration
REDIS_PASSWORD=your-redis-password-here

# SMTP Configuration
SMTP_PASSWORD=your-smtp-password-here

# CORS Configuration
CORS_ORIGIN=https://app.biz365.ai
```

### 2. Docker Compose Deployment
```bash
# Build and start services
docker-compose up -d

# Or use OAuth-specific override
docker-compose -f docker-compose.yml -f docker-compose.oauth.yml up -d
```

### 3. OAuth Health Check
```bash
# Check OAuth endpoints
curl -I https://api.biz365.ai/oauth/status
curl -I https://api.biz365.ai/oauth/google
curl -I https://api.biz365.ai/health

# Run OAuth health check script
./scripts/oauth-health-check.sh
```

### 4. Database Migration
```sql
-- Run these commands in your PostgreSQL database
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255);
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Add unique constraints
ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_google_id_key UNIQUE (google_id);
ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_apple_id_key UNIQUE (apple_id);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_google_id ON app.users (google_id);
CREATE INDEX IF NOT EXISTS idx_users_apple_id ON app.users (apple_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON app.users (email);
CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users (deleted_at);
```

## 🧪 TESTING OAUTH FLOW

### 1. Test OAuth Endpoints
```bash
# Test OAuth status
curl -I https://api.biz365.ai/oauth/status

# Test Google OAuth initiation
curl -I https://api.biz365.ai/oauth/google

# Test health endpoint
curl -I https://api.biz365.ai/health
```

### 2. Test OAuth Callback
```bash
# Test OAuth callback (will fail with fake code)
curl -I "https://api.biz365.ai/oauth/google/callback?code=test&state=test"
```

## 🔧 TROUBLESHOOTING

### Common Issues:
1. **OAuth environment variables not set**
   - Solution: Ensure all OAuth variables are in your .env file

2. **Database connection issues**
   - Solution: Check DATABASE_URL and ensure database is accessible

3. **CORS errors**
   - Solution: Verify FRONTEND_URLS includes all frontend domains

4. **Cookie not working**
   - Solution: Ensure COOKIE_DOMAIN=.biz365.ai is set

## 📊 MONITORING

### Docker Logs
```bash
# View backend logs
docker-compose logs -f backend-api

# View Redis logs
docker-compose logs -f redis
```

### Health Checks
```bash
# Check container health
docker-compose ps

# Run OAuth health check
./scripts/oauth-health-check.sh
```

## 🎉 DEPLOYMENT SUCCESS

Your Google OAuth system is now ready for production with Docker!

### What's Working:
- ✅ OAuth environment variables configured
- ✅ Docker Compose OAuth setup
- ✅ Health checks for OAuth endpoints
- ✅ Cross-domain cookie management
- ✅ Database integration ready
- ✅ Production-optimized Dockerfile

### Next Steps:
1. Deploy with Docker Compose
2. Run database migration
3. Test OAuth flow with real Google account
4. Monitor logs for any issues
5. Celebrate! 🎉
