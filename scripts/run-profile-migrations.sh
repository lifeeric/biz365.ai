#!/bin/bash

# Script to run profile-related database migrations
# This script adds all missing fields for the Profile page functionality

set -e

echo "🚀 Starting Profile Database Migrations..."

# Check if we have the required environment variables
if [ -z "$DATABASE_URL" ]; then
    echo "❌ Error: DATABASE_URL environment variable is not set"
    echo "Please set DATABASE_URL before running migrations"
    exit 1
fi

echo "📊 Database URL: ${DATABASE_URL}"

# Run the migrations in order
echo "📝 Running migration 014: Add Profile Fields to Users Table..."
psql "$DATABASE_URL" -f "db/migrations/014_add_profile_fields.sql"

echo "📝 Running migration 015: Create User Profiles Table..."
psql "$DATABASE_URL" -f "db/migrations/015_create_user_profiles_table.sql"

echo "✅ Profile migrations completed successfully!"

# Verify the migrations
echo "🔍 Verifying migrations..."

echo "📋 Checking users table structure..."
psql "$DATABASE_URL" -c "\d app.users"

echo "📋 Checking user_profiles table structure..."
psql "$DATABASE_URL" -c "\d app.user_profiles"

echo "📊 Checking indexes..."
psql "$DATABASE_URL" -c "SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'app' AND tablename IN ('users', 'user_profiles');"

echo "🎉 All profile migrations completed and verified!"
