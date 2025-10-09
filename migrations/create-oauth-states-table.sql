-- Create OAuth states table for reliable state management
CREATE TABLE IF NOT EXISTS app.oauth_states (
    id UUID PRIMARY KEY,
    state VARCHAR(255) NOT NULL UNIQUE,
    code_verifier TEXT NOT NULL,
    nonce VARCHAR(255) NOT NULL,
    context VARCHAR(50) NOT NULL DEFAULT 'login',
    next_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ
);

-- Create index for efficient lookups
CREATE INDEX IF NOT EXISTS idx_oauth_states_state ON app.oauth_states(state);
CREATE INDEX IF NOT EXISTS idx_oauth_states_expires ON app.oauth_states(expires_at);

-- Clean up expired states (run periodically)
CREATE OR REPLACE FUNCTION app.cleanup_expired_oauth_states()
RETURNS void AS $$
BEGIN
    DELETE FROM app.oauth_states 
    WHERE expires_at < NOW() - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;
