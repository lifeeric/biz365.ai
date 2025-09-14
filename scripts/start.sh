#!/bin/sh

# Startup script for Biz365 Backend
# This script runs database migrations before starting the server

echo "🚀 Starting Biz365 Backend..."

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
echo "🔍 Testing database connection with detailed error logging..."
until node -e "
const { db } = require('./dist/db/db');
console.log('DATABASE_URL:', process.env.DATABASE_URL);
console.log('DB_HOST:', process.env.DB_HOST);
console.log('DB_PORT:', process.env.DB_PORT);
console.log('DB_NAME:', process.env.DB_NAME);
console.log('DB_USER:', process.env.DB_USER);
console.log('Parsed config:', db.getConfig());
db.query('SELECT 1')
  .then(() => {
    console.log('✅ PostgreSQL database connection successful');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ PostgreSQL database connection failed:');
    console.error('Error message:', err.message);
    console.error('Error code:', err.code);
    console.error('Error detail:', err.detail);
    console.error('Error hint:', err.hint);
    console.error('Full error:', JSON.stringify(err, null, 2));
    console.error('Stack trace:', err.stack);
    console.log('⏳ PostgreSQL database not ready yet, retrying in 2 seconds...');
    process.exit(1);
  });
"; do
  sleep 2
done

# Skip database migrations - database already set up with explicit SQL
echo "⏭️  Skipping database migrations - database already configured"

# Start the server
echo "🚀 Starting server..."
exec node dist/server.js
