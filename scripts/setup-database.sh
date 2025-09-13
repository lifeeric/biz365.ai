#!/bin/bash
# Database setup script for Biz365 Backend
# Creates required roles, schemas, and extensions

set -euo pipefail

echo "🔧 Setting up database infrastructure..."

# 1) Create role if missing
echo "📝 Creating supabase_admin role..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='supabase_admin') THEN
    CREATE ROLE supabase_admin NOLOGIN;
  END IF;
END \$\$;"

# 2) Create schema 'app' and hand it to supabase_admin
echo "📁 Creating app schema..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE SCHEMA IF NOT EXISTS app;"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "ALTER SCHEMA app OWNER TO supabase_admin;"

# 3) Create common extensions if your SQL uses them
echo "🔌 Creating PostgreSQL extensions..."
psql "$DATABASE_URL" -c 'CREATE EXTENSION IF NOT EXISTS "pgcrypto";'   || true
psql "$DATABASE_URL" -c 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";'  || true
psql "$DATABASE_URL" -c 'CREATE EXTENSION IF NOT EXISTS "citext";'     || true

echo "✅ Database infrastructure setup complete!"
