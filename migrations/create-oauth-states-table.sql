-- OAuth states table already exists with correct structure
-- This migration is for reference only

-- The actual table structure (already exists):
-- id: uuid (primary key)
-- state: character varying (unique, not null)
-- code_verifier: text (not null)
-- nonce: character varying (not null)
-- context: character varying (not null)
-- next_url: text (nullable)
-- created_at: timestamp with time zone (not null)
-- expires_at: timestamp with time zone (not null)
-- used_at: timestamp with time zone (nullable)

-- Indexes already exist:
-- oauth_states_pkey (primary key)
-- oauth_states_state_key (unique index on state)
-- idx_oauth_states_state (index on state)
-- idx_oauth_states_expires (index on expires_at)

-- Clean up any existing expired states
DELETE FROM app.oauth_states WHERE expires_at < NOW();
