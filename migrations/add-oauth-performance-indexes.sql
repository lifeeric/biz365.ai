-- Add performance indexes and constraints for OAuth flow
-- Migration for OAuth performance optimization

-- 1. Add unique constraint on users.email for active users only
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_active 
ON app.users(email) WHERE deleted_at IS NULL;

-- 2. Add unique constraint on oauth_accounts provider + provider_user_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_oauth_accounts_provider_sub 
ON app.oauth_accounts(provider, provider_user_id);

-- 3. Add index on otp_requests for email lookups
CREATE INDEX IF NOT EXISTS idx_otp_requests_email_purpose 
ON app.otp_requests(email, purpose, expires_at);

-- 4. Add index on refresh_tokens for user lookups
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id 
ON app.refresh_tokens(user_id);

-- 5. Add index on analytics_events for organization queries
CREATE INDEX IF NOT EXISTS idx_analytics_events_org_occurred 
ON app.analytics_events(organization_id, occurred_at);

-- 6. Add index on nfc_tags for organization queries
CREATE INDEX IF NOT EXISTS idx_nfc_tags_org_active 
ON app.nfc_tags(organization_id, is_active) WHERE deleted_at IS NULL;

-- 7. Add foreign key constraints
ALTER TABLE app.oauth_accounts 
ADD CONSTRAINT fk_oauth_accounts_user_id 
FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE;

-- 8. Add check constraints for data integrity
ALTER TABLE app.users 
ADD CONSTRAINT users_email_format 
CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

-- 9. Add check constraint for OTP hash length
ALTER TABLE app.otp_requests 
ADD CONSTRAINT otp_requests_code_length 
CHECK (LENGTH(otp_hash) >= 10);

-- 10. Add check constraint for BizTag format
ALTER TABLE app.nfc_tags 
ADD CONSTRAINT nfc_tags_bizcode_format 
CHECK (bizcode ~* '^BZ[A-Z0-9]{6}$');
