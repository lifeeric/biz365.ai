-- Add performance indexes and constraints for OAuth flow
-- Migration for OAuth performance optimization

-- 1. Add unique constraint on users.email for active users only
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_active 
ON app.users(email) WHERE deleted_at IS NULL;

DO $$
BEGIN
    IF to_regclass('app.oauth_accounts') IS NOT NULL THEN
        EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_oauth_accounts_provider_sub ON app.oauth_accounts(provider, provider_user_id)';
    ELSE
        RAISE NOTICE 'app.oauth_accounts table not present; skipping provider unique index';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.otp_requests') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_otp_requests_email_purpose ON app.otp_requests(email, purpose, expires_at)';
    ELSE
        RAISE NOTICE 'app.otp_requests table not present; skipping email/purpose index';
    END IF;
END $$;

-- 4. Add index on refresh_tokens for user lookups
DO $$
BEGIN
    IF to_regclass('app.refresh_tokens') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON app.refresh_tokens(user_id)';
    ELSE
        RAISE NOTICE 'app.refresh_tokens table not present; skipping user index';
    END IF;
END $$;

-- 5. Add index on analytics_events for organization queries
DO $$
BEGIN
    IF to_regclass('app.analytics_events') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_analytics_events_org_occurred ON app.analytics_events(organization_id, occurred_at)';
    ELSE
        RAISE NOTICE 'app.analytics_events table not present; skipping organization index';
    END IF;
END $$;

-- 6. Add index on nfc_tags for organization queries
DO $$
BEGIN
    IF to_regclass('app.nfc_tags') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_nfc_tags_org_active ON app.nfc_tags(organization_id, is_active) WHERE deleted_at IS NULL';
    ELSE
        RAISE NOTICE 'app.nfc_tags table not present; skipping organization active index';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.oauth_accounts') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.table_constraints tc
            WHERE tc.table_schema = 'app'
              AND tc.table_name = 'oauth_accounts'
              AND tc.constraint_name = 'fk_oauth_accounts_user_id'
        ) THEN
            EXECUTE 'ALTER TABLE app.oauth_accounts ADD CONSTRAINT fk_oauth_accounts_user_id FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE';
        END IF;
    ELSE
        RAISE NOTICE 'app.oauth_accounts table not present; skipping foreign key constraint';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.users') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'users_email_format'
              AND conrelid = 'app.users'::regclass
        ) THEN
            EXECUTE $sql$
                ALTER TABLE app.users 
                ADD CONSTRAINT users_email_format 
                CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
            $sql$;
        END IF;
    END IF;
END $$;

-- 9. Add check constraint for OTP hash length
DO $$
BEGIN
    IF to_regclass('app.otp_requests') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'otp_requests_code_length'
              AND conrelid = 'app.otp_requests'::regclass
        ) THEN
            EXECUTE $sql$
                ALTER TABLE app.otp_requests 
                ADD CONSTRAINT otp_requests_code_length 
                CHECK (LENGTH(otp_hash) >= 10)
            $sql$;
        END IF;
    ELSE
        RAISE NOTICE 'app.otp_requests table not present; skipping OTP length check';
    END IF;
END $$;

-- 10. Add check constraint for BizTag format
DO $$
BEGIN
    IF to_regclass('app.nfc_tags') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'nfc_tags_bizcode_format'
              AND conrelid = 'app.nfc_tags'::regclass
        ) THEN
            EXECUTE $sql$
                ALTER TABLE app.nfc_tags 
                ADD CONSTRAINT nfc_tags_bizcode_format 
                CHECK (bizcode ~* '^BZ[A-Z0-9]{6}$')
            $sql$;
        END IF;
    ELSE
        RAISE NOTICE 'app.nfc_tags table not present; skipping bizcode check';
    END IF;
END $$;
