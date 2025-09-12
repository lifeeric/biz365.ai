#!/bin/sh

# Startup script for Biz365 Backend
# This script runs database migrations before starting the server

echo "🚀 Starting Biz365 Backend..."

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
until node -e "
const { pool } = require('./dist/db/pg');
pool.query('SELECT 1')
  .then(() => {
    console.log('✅ Database connection successful');
    process.exit(0);
  })
  .catch((err) => {
    console.log('⏳ Database not ready yet, retrying in 2 seconds...');
    process.exit(1);
  });
" 2>/dev/null; do
  sleep 2
done

# Run database migrations
echo "🔄 Running database migrations..."
npm run migrate

# Check if migrations were successful
if [ $? -eq 0 ]; then
  echo "✅ Database migrations completed successfully"
else
  echo "❌ Database migrations failed"
  exit 1
fi

# Start the server
echo "🚀 Starting server..."
exec node dist/server.js
