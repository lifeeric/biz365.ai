#!/bin/bash
# Coolify post-deployment script
# Handles database setup and migrations automatically

set -euo pipefail

echo "🚀 Starting post-deployment database setup..."

# Install PostgreSQL client if not available
if ! command -v psql &> /dev/null; then
  echo "📦 Installing PostgreSQL client..."
  if command -v apk &> /dev/null; then
    apk add --no-cache postgresql-client
  elif command -v apt-get &> /dev/null; then
    apt-get update && apt-get install -y postgresql-client
  else
    echo "❌ Cannot install PostgreSQL client - unsupported package manager"
    exit 1
  fi
fi

# Run database setup
echo "🔧 Setting up database infrastructure..."
./scripts/setup-database.sh

# Run migrations
echo "🗄️  Running database migrations..."
./scripts/run-migrations.sh

echo "✅ Post-deployment setup complete!"
