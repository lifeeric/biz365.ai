#!/bin/bash
# Safe migration runner with error handling and ledger tracking
# Ensures migrations are applied in order and stops on first error

set -euo pipefail

echo "🗄️  Running database migrations..."

# Ensure migrations table exists
echo "📋 Creating migrations ledger..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE TABLE IF NOT EXISTS public._migrations (
  filename text PRIMARY KEY, 
  applied_at timestamptz NOT NULL DEFAULT now()
);"

# Clean any failed migrations from previous runs (optional - uncomment if needed)
# echo "🧹 Cleaning failed migration entries..."
# psql "$DATABASE_URL" -c "DELETE FROM public._migrations WHERE filename NOT IN (SELECT filename FROM (SELECT filename FROM public._migrations ORDER BY applied_at) t);" || true

# Run migrations in order
for f in $(ls -1 ./db/migrations/*.sql | sort); do
  base=$(basename "$f")
  echo "➡️  Processing $base..."
  
  # Check if already applied
  already_applied=$(psql "$DATABASE_URL" -tA -c "SELECT 1 FROM public._migrations WHERE filename='${base}' LIMIT 1;" || echo "")
  
  if [ "$already_applied" = "1" ]; then
    echo "   ✅ $base already applied, skipping"
  else
    echo "   🔄 Applying $base..."
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "INSERT INTO public._migrations(filename) VALUES ('${base}');"
    echo "   ✅ $base applied successfully"
  fi
done

echo "🎉 All migrations completed successfully!"

# Show migration status
echo "📊 Migration Status:"
psql "$DATABASE_URL" -c "SELECT filename, applied_at FROM public._migrations ORDER BY applied_at;"

# Verify schema
echo "🔍 Verifying database schema..."
psql "$DATABASE_URL" -c "\dn" || echo "Schema listing failed"
psql "$DATABASE_URL" -c "\dt app.*" || echo "Table listing failed"
