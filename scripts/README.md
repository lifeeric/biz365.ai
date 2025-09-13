# Database Migration Scripts

This directory contains scripts for setting up and running database migrations for the Biz365 Backend.

## Scripts Overview

### 1. `setup-database.sh`
Creates the required database infrastructure:
- Creates `supabase_admin` role (if missing)
- Creates `app` schema and assigns ownership to `supabase_admin`
- Installs common PostgreSQL extensions (`pgcrypto`, `uuid-ossp`, `citext`)

### 2. `run-migrations.sh`
Safely runs database migrations with error handling:
- Creates migration tracking table (`public._migrations`)
- Runs migrations in order (alphabetical by filename)
- Stops on first error to prevent partial state
- Tracks applied migrations to avoid duplicates
- Provides status reporting

### 3. `post-deploy.sh`
Complete post-deployment automation:
- Installs PostgreSQL client if needed
- Runs database setup
- Runs migrations
- Designed for Coolify post-deployment hooks

## Usage

### Manual Setup (Development)
```bash
# Setup database infrastructure
./scripts/setup-database.sh

# Run migrations
./scripts/run-migrations.sh
```

### Coolify Deployment
Add as **Post-deployment command** in Coolify:
```bash
./scripts/post-deploy.sh
```

## Migration Files

Migration files are located in `db/migrations/` and should be:
- Named with sequential numbers (e.g., `001_initial.sql`, `002_users.sql`)
- Written in SQL
- Use `app` schema for application tables
- Include proper error handling for idempotent operations

## Troubleshooting

### Common Issues

1. **Role/schema missing**: Run `setup-database.sh` first
2. **Migration fails**: Check logs for specific SQL errors
3. **Partial unique constraints**: Use `CREATE UNIQUE INDEX ... WHERE ...` instead of table constraints
4. **Migration already applied**: Scripts track applied migrations automatically

### Manual Cleanup
```bash
# Reset migration tracking (use with caution)
psql "$DATABASE_URL" -c "DELETE FROM public._migrations;"
```

## Environment Variables

Required environment variables:
- `DATABASE_URL`: PostgreSQL connection string pointing to supabase-db

## Security Notes

- Scripts use `set -euo pipefail` for strict error handling
- Migration tracking prevents duplicate application
- All operations are idempotent and safe to re-run
