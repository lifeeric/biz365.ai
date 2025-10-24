-- Add refresh token handling tables and columns
-- Migration for Task 5: Refresh token handling

-- Create refresh_tokens table
CREATE TABLE IF NOT EXISTS app.refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    token_encrypted TEXT NOT NULL,
    access_token_hash VARCHAR(64) NOT NULL, -- SHA256 hash of access token
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_used_at TIMESTAMP WITH TIME ZONE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
DO $$
BEGIN
    -- Create index on refresh_tokens.user_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'refresh_tokens' AND indexname = 'idx_refresh_tokens_user_id') THEN
        EXECUTE 'CREATE INDEX idx_refresh_tokens_user_id ON app.refresh_tokens(user_id)';
    END IF;
    
    -- Create index on refresh_tokens.expires_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'refresh_tokens' AND indexname = 'idx_refresh_tokens_expires_at') THEN
        EXECUTE 'CREATE INDEX idx_refresh_tokens_expires_at ON app.refresh_tokens(expires_at)';
    END IF;
    
    -- Create index on refresh_tokens.revoked_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'refresh_tokens' AND indexname = 'idx_refresh_tokens_revoked_at') THEN
        EXECUTE 'CREATE INDEX idx_refresh_tokens_revoked_at ON app.refresh_tokens(revoked_at)';
    END IF;
    
    -- Create index on refresh_tokens active tokens if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'refresh_tokens' AND indexname = 'idx_refresh_tokens_active') THEN
        EXECUTE 'CREATE INDEX idx_refresh_tokens_active ON app.refresh_tokens(user_id, revoked_at, expires_at)';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.oauth_accounts') IS NOT NULL THEN
        EXECUTE $sql$
            ALTER TABLE app.oauth_accounts 
            ADD COLUMN IF NOT EXISTS refresh_token_encrypted TEXT,
            ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP WITH TIME ZONE
        $sql$;
    ELSE
        RAISE NOTICE 'app.oauth_accounts table not present; skipping column additions';
    END IF;
END $$;

-- Add indexes for oauth_accounts refresh token columns
DO $$
BEGIN
    IF to_regclass('app.oauth_accounts') IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_accounts' AND indexname = 'idx_oauth_accounts_refresh_token') THEN
            EXECUTE 'CREATE INDEX idx_oauth_accounts_refresh_token ON app.oauth_accounts(refresh_token_encrypted)';
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_accounts' AND indexname = 'idx_oauth_accounts_rotated_at') THEN
            EXECUTE 'CREATE INDEX idx_oauth_accounts_rotated_at ON app.oauth_accounts(rotated_at)';
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_accounts' AND indexname = 'idx_oauth_accounts_revoked_at') THEN
            EXECUTE 'CREATE INDEX idx_oauth_accounts_revoked_at ON app.oauth_accounts(revoked_at)';
        END IF;
    ELSE
        RAISE NOTICE 'app.oauth_accounts table not present; skipping refresh token indexes';
    END IF;
END $$;

-- Create function to clean up expired refresh tokens
CREATE OR REPLACE FUNCTION app.cleanup_expired_refresh_tokens()
RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER;
BEGIN
    UPDATE app.refresh_tokens 
    SET revoked_at = NOW(), updated_at = NOW()
    WHERE expires_at < NOW() AND revoked_at IS NULL;
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    
    -- Also clean up old revoked tokens (older than 30 days)
    DELETE FROM app.refresh_tokens 
    WHERE revoked_at IS NOT NULL 
    AND revoked_at < NOW() - INTERVAL '30 days';
    
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to revoke all user refresh tokens
CREATE OR REPLACE FUNCTION app.revoke_user_refresh_tokens(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
    revoked_count INTEGER;
BEGIN
    UPDATE app.refresh_tokens 
    SET revoked_at = NOW(), updated_at = NOW()
    WHERE user_id = p_user_id AND revoked_at IS NULL;
    
    GET DIAGNOSTICS revoked_count = ROW_COUNT;
    
    RETURN revoked_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to get user active refresh tokens count
CREATE OR REPLACE FUNCTION app.get_user_active_refresh_tokens_count(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
    active_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO active_count
    FROM app.refresh_tokens 
    WHERE user_id = p_user_id 
    AND revoked_at IS NULL 
    AND expires_at > NOW();
    
    RETURN active_count;
END;
$$ LANGUAGE plpgsql;

-- Add trigger to update updated_at on refresh_tokens
CREATE OR REPLACE FUNCTION app.update_refresh_tokens_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_refresh_tokens_updated_at ON app.refresh_tokens;

CREATE TRIGGER trigger_update_refresh_tokens_updated_at
    BEFORE UPDATE ON app.refresh_tokens
    FOR EACH ROW
    EXECUTE FUNCTION app.update_refresh_tokens_updated_at();

-- Add trigger to update updated_at on oauth_accounts
CREATE OR REPLACE FUNCTION app.update_oauth_accounts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
    IF to_regclass('app.oauth_accounts') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS trigger_update_oauth_accounts_updated_at ON app.oauth_accounts';
        EXECUTE $sql$
            CREATE TRIGGER trigger_update_oauth_accounts_updated_at
                BEFORE UPDATE ON app.oauth_accounts
                FOR EACH ROW
                EXECUTE FUNCTION app.update_oauth_accounts_updated_at()
        $sql$;
    ELSE
        RAISE NOTICE 'app.oauth_accounts table not present; skipping trigger creation';
    END IF;
END $$;

-- Create a scheduled job to clean up expired tokens (if pg_cron is available)
-- This would need to be set up separately in production
-- SELECT cron.schedule('cleanup-expired-refresh-tokens', '0 2 * * *', 'SELECT app.cleanup_expired_refresh_tokens();');

COMMENT ON TABLE app.refresh_tokens IS 'Encrypted refresh tokens with rotation support';
COMMENT ON COLUMN app.refresh_tokens.token_encrypted IS 'AES-256-GCM encrypted refresh token data';
COMMENT ON COLUMN app.refresh_tokens.access_token_hash IS 'SHA256 hash of the associated access token';
COMMENT ON COLUMN app.refresh_tokens.last_used_at IS 'When the refresh token was last used';
COMMENT ON COLUMN app.refresh_tokens.revoked_at IS 'When the refresh token was revoked (if any)';

DO $$
BEGIN
    IF to_regclass('app.oauth_accounts') IS NOT NULL THEN
        EXECUTE 'COMMENT ON COLUMN app.oauth_accounts.refresh_token_encrypted IS ''AES-256-GCM encrypted OAuth refresh token''';
        EXECUTE 'COMMENT ON COLUMN app.oauth_accounts.rotated_at IS ''When the refresh token was last rotated''';
        EXECUTE 'COMMENT ON COLUMN app.oauth_accounts.revoked_at IS ''When the OAuth account was revoked (if any)''';
    ELSE
        RAISE NOTICE 'app.oauth_accounts table not present; skipping column comments';
    END IF;
END $$;
