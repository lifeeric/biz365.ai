#!/bin/sh

# Startup script for Biz365 Backend
# This script runs database migrations before starting the server

echo "🚀 Starting Biz365 Backend..."

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
echo "🔍 Testing database connection with detailed error logging..."
until node -e "
const { pool } = require('./dist/db/pg');
console.log('DATABASE_URL:', process.env.DATABASE_URL);
console.log('DB_HOST:', process.env.DB_HOST);
console.log('DB_PORT:', process.env.DB_PORT);
console.log('DB_NAME:', process.env.DB_NAME);
console.log('DB_USER:', process.env.DB_USER);
pool.query('SELECT 1')
  .then(() => {
    console.log('✅ Database connection successful');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Database connection failed:');
    console.error('Error message:', err.message);
    console.error('Error code:', err.code);
    console.error('Error detail:', err.detail);
    console.error('Error hint:', err.hint);
    console.error('Full error:', err);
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
