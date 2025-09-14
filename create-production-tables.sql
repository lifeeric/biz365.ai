-- Create production database tables for Biz365 OTP system
-- Run this in your production PostgreSQL database

-- Create app schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS app;

-- Grant permissions to biz365_user
GRANT USAGE ON SCHEMA app TO biz365_user;
GRANT CREATE ON SCHEMA app TO biz365_user;

-- Create users table
CREATE TABLE IF NOT EXISTS app.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    full_name VARCHAR(200) GENERATED ALWAYS AS (TRIM(CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')))) STORED,
    mobile VARCHAR(20),
    country_code VARCHAR(10),
    password_hash VARCHAR(255),
    email_verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_login_at TIMESTAMP WITH TIME ZONE,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create otp_requests table
CREATE TABLE IF NOT EXISTS app.otp_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    purpose VARCHAR(50) NOT NULL DEFAULT 'login',
    otp_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    attempts INTEGER DEFAULT 0,
    max_attempts INTEGER DEFAULT 5,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON app.users(email);
CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users(deleted_at);
CREATE INDEX IF NOT EXISTS idx_otp_requests_email_purpose ON app.otp_requests(email, purpose);
CREATE INDEX IF NOT EXISTS idx_otp_requests_expires_at ON app.otp_requests(expires_at);
CREATE INDEX IF NOT EXISTS idx_otp_requests_created_at ON app.otp_requests(created_at);

-- Grant permissions on tables
GRANT ALL PRIVILEGES ON app.users TO biz365_user;
GRANT ALL PRIVILEGES ON app.otp_requests TO biz365_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO biz365_user;

-- Disable RLS for now (can be enabled later with proper policies)
ALTER TABLE app.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.otp_requests DISABLE ROW LEVEL SECURITY;

-- Insert a test user for OTP login testing
INSERT INTO app.users (email, first_name, last_name, mobile, country_code, password_hash, email_verified_at)
VALUES ('admin@biz365.ai', 'Admin', 'User', '1234567890', '+1', 'test-hash', NOW())
ON CONFLICT (email) DO NOTHING;

-- Show created tables
SELECT 
    schemaname,
    tablename,
    tableowner
FROM pg_tables 
WHERE schemaname = 'app'
ORDER BY tablename;
