# Database Configuration for Coolify Deployment

## Overview
This document outlines the database configuration changes made to ensure proper connectivity between the backend API and PostgreSQL/Redis services in Coolify.

## Key Changes Made

### 1. Internal Hostname Configuration
**Before (External):**
```bash
DATABASE_URL=postgresql://biz365_user:${POSTGRES_PASSWORD}@db.biz365.ai:5432/biz365_prod
REDIS_URL=redis://redis.biz365.ai:6379
```

**After (Internal):**
```bash
DATABASE_URL=postgresql://biz365_user:${POSTGRES_PASSWORD}@postgres:5432/biz365_prod
REDIS_URL=redis://redis:6379
```

### 2. Environment Files Updated
- `backend/env.production` - Production environment with internal hostnames
- `backend/coolify.env` - Coolify-specific environment file
- `deployment/envs/backend.env` - Deployment environment with internal hostnames

### 3. Database Migration Improvements
- Enhanced `scripts/migrate.ts` with better error handling and logging
- Added connection testing before running migrations
- Improved migration status reporting

### 4. Docker Configuration
- Updated `backend/Dockerfile` to include migration files and scripts
- Created `scripts/start.sh` startup script that:
  - Waits for database to be ready
  - Runs migrations before starting the server
  - Provides detailed logging

## Coolify Service Names

### Database Service
- **Service Name**: `postgres`
- **Internal Hostname**: `postgres`
- **Port**: `5432`
- **Database**: `biz365_prod`
- **User**: `biz365_user`

### Redis Service
- **Service Name**: `redis`
- **Internal Hostname**: `redis`
- **Port**: `6379`

## Environment Variables

### Required Environment Variables
```bash
# Database
POSTGRES_PASSWORD=your_secure_password
DATABASE_URL=postgresql://biz365_user:${POSTGRES_PASSWORD}@postgres:5432/biz365_prod

# Redis
REDIS_PASSWORD=your_redis_password
REDIS_URL=redis://redis:6379

# JWT
JWT_SECRET=your_jwt_secret

# Email
SMTP_PASSWORD=your_smtp_password
```

### Optional Environment Variables
```bash
# OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
APPLE_TEAM_ID=your_apple_team_id
APPLE_KEY_ID=your_apple_key_id
APPLE_PRIVATE_KEY=your_apple_private_key
APPLE_CLIENT_ID=your_apple_client_id

# OpenAI
OPENAI_API_KEY=your_openai_api_key
```

## Deployment Process

### 1. Deploy Database First
```bash
# Deploy PostgreSQL and Redis services
cd database/
# Use coolify.yml configuration
```

### 2. Deploy Backend
```bash
# Deploy backend with environment variables
cd backend/
# Use coolify.env for environment variables
```

### 3. Verify Connection
The backend will automatically:
1. Wait for database to be ready
2. Run database migrations
3. Start the API server

## Migration Process

### Automatic Migrations
Migrations run automatically on container startup via `scripts/start.sh`:
1. Tests database connection
2. Runs all pending migrations
3. Reports success/failure status

### Manual Migration
```bash
# Run migrations manually
npm run migrate
```

### Migration Files
- Location: `backend/db/migrations/`
- Format: `{timestamp}_{description}.sql`
- Tracking: `app_migrations` table

## Troubleshooting

### Database Connection Issues
1. **Check service names**: Ensure `postgres` and `redis` services are deployed
2. **Verify environment variables**: Check `POSTGRES_PASSWORD` and `REDIS_PASSWORD`
3. **Check network connectivity**: Services must be in the same Coolify project
4. **Review logs**: Check container logs for connection errors

### Migration Issues
1. **Check database permissions**: Ensure user has CREATE/ALTER permissions
2. **Verify migration files**: Check syntax in SQL files
3. **Review migration logs**: Look for specific error messages
4. **Manual rollback**: If needed, manually revert problematic migrations

### Common Error Messages
- `ECONNREFUSED`: Database service not running or wrong hostname
- `ENOTFOUND`: Service name not found (check Coolify service names)
- `authentication failed`: Wrong password or user doesn't exist
- `database does not exist`: Database not created or wrong name

## Security Considerations

### Database Security
- Use strong passwords for `POSTGRES_PASSWORD` and `REDIS_PASSWORD`
- Keep `JWT_SECRET` secure and unique
- Regularly rotate credentials
- Monitor database access logs

### Network Security
- Services communicate internally within Coolify
- No external database access required
- Use environment variables for sensitive data
- Enable SSL/TLS for production databases

## Monitoring

### Health Checks
- Database: `pg_isready` command
- Redis: `redis-cli ping` command
- Backend: HTTP health endpoint at `/health`

### Logging
- Migration logs: Console output during startup
- Application logs: Structured JSON logging
- Error tracking: Detailed error messages with context

## Backup Strategy

### Database Backups
- Enable PostgreSQL automated backups in Coolify
- Regular backup verification
- Point-in-time recovery capability

### Configuration Backups
- Version control all environment files
- Document all custom configurations
- Maintain deployment runbooks

This configuration ensures reliable database connectivity and proper migration handling in the Coolify deployment environment.
