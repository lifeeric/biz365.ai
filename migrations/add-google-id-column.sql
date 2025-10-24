-- Add google_id column to users table for OAuth authentication
-- This column stores the Google user ID for direct Google OAuth sign-in

-- Add the google_id column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
    AND table_name = 'users' 
    AND column_name = 'google_id'
  ) THEN
    ALTER TABLE app.users 
    ADD COLUMN google_id TEXT;
    
    -- Add index for faster lookups
    CREATE INDEX idx_users_google_id ON app.users(google_id) WHERE google_id IS NOT NULL;
    
    -- Add unique constraint to prevent duplicate Google IDs
    ALTER TABLE app.users 
    ADD CONSTRAINT uq_users_google_id UNIQUE (google_id);
    
    RAISE NOTICE 'google_id column added successfully';
  ELSE
    RAISE NOTICE 'google_id column already exists';
  END IF;
END $$;

-- Migrate existing data from oauth_accounts to google_id column when source table is available
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'app'
      AND table_name = 'oauth_accounts'
  ) THEN
    EXECUTE $sql$
      UPDATE app.users AS u
      SET google_id = oa.provider_user_id
      FROM app.oauth_accounts AS oa
      WHERE oa.user_id = u.id 
        AND oa.provider = 'google'
        AND u.google_id IS NULL
    $sql$;
  ELSE
    RAISE NOTICE 'app.oauth_accounts table not present; skipping google_id backfill';
  END IF;
END $$;

-- Add comment for documentation
COMMENT ON COLUMN app.users.google_id IS 'Google OAuth user ID for direct Google sign-in authentication';
