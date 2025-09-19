# PowerShell Script to run profile-related database migrations
# This script adds all missing fields for the Profile page functionality

Write-Host "🚀 Starting Profile Database Migrations..." -ForegroundColor Green

# Check if we have the required environment variables
if (-not $env:DATABASE_URL) {
    Write-Host "❌ Error: DATABASE_URL environment variable is not set" -ForegroundColor Red
    Write-Host "Please set DATABASE_URL before running migrations" -ForegroundColor Yellow
    exit 1
}

Write-Host "📊 Database URL: $env:DATABASE_URL" -ForegroundColor Cyan

# Run the migrations in order
Write-Host "📝 Running migration 014: Add Profile Fields to Users Table..." -ForegroundColor Yellow
psql $env:DATABASE_URL -f "db/migrations/014_add_profile_fields.sql"

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Migration 014 failed!" -ForegroundColor Red
    exit 1
}

Write-Host "📝 Running migration 015: Create User Profiles Table..." -ForegroundColor Yellow
psql $env:DATABASE_URL -f "db/migrations/015_create_user_profiles_table.sql"

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Migration 015 failed!" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Profile migrations completed successfully!" -ForegroundColor Green

# Verify the migrations
Write-Host "🔍 Verifying migrations..." -ForegroundColor Cyan

Write-Host "📋 Checking users table structure..." -ForegroundColor Yellow
psql $env:DATABASE_URL -c "\d app.users"

Write-Host "📋 Checking user_profiles table structure..." -ForegroundColor Yellow
psql $env:DATABASE_URL -c "\d app.user_profiles"

Write-Host "📊 Checking indexes..." -ForegroundColor Yellow
psql $env:DATABASE_URL -c "SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'app' AND tablename IN ('users', 'user_profiles');"

Write-Host "🎉 All profile migrations completed and verified!" -ForegroundColor Green
