-- Create only the missing otp_requests table
-- Run this in your PostgreSQL GUI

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
CREATE INDEX IF NOT EXISTS idx_otp_requests_email_purpose ON app.otp_requests(email, purpose);
CREATE INDEX IF NOT EXISTS idx_otp_requests_expires_at ON app.otp_requests(expires_at);
CREATE INDEX IF NOT EXISTS idx_otp_requests_created_at ON app.otp_requests(created_at);

-- Grant permissions
GRANT ALL PRIVILEGES ON app.otp_requests TO biz365_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO biz365_user;

-- Verify the table was created
SELECT 
    table_name,
    table_type
FROM information_schema.tables 
WHERE table_schema = 'app' 
AND table_name = 'otp_requests';
