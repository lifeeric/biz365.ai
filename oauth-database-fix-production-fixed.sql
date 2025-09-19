-- =========================================
-- OAUTH DATABASE SCHEMA FIX - PRODUCTION (FIXED)
-- =========================================
-- Run these SQL commands in your production database

-- 1. Add missing columns to users table
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255);
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS login_count INTEGER DEFAULT 0;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 2. Add missing columns to organizations table
ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE;

-- 3. Create oauth_accounts table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.oauth_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'apple')),
  provider_user_id TEXT NOT NULL,
  email_at_provider TEXT,
  name_at_provider TEXT,
  avatar_url TEXT,
  access_token TEXT,
  linked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(provider, provider_user_id),
  UNIQUE(user_id, provider)
);

-- 4. Create organizations table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 5. Create organization_members table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  user_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
  invited_by UUID,
  invited_at TIMESTAMP WITH TIME ZONE,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE(organization_id, user_id)
);

-- 6. Add unique constraints (with error handling)
DO $$
BEGIN
    -- Add google_id unique constraint if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'users_google_id_key' 
        AND table_schema = 'app' 
        AND table_name = 'users'
    ) THEN
        ALTER TABLE app.users ADD CONSTRAINT users_google_id_key UNIQUE (google_id);
    END IF;
    
    -- Add apple_id unique constraint if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'users_apple_id_key' 
        AND table_schema = 'app' 
        AND table_name = 'users'
    ) THEN
        ALTER TABLE app.users ADD CONSTRAINT users_apple_id_key UNIQUE (apple_id);
    END IF;
END $$;

-- 7. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_google_id ON app.users (google_id);
CREATE INDEX IF NOT EXISTS idx_users_apple_id ON app.users (apple_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON app.users (email);
CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users (deleted_at);
CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider ON app.oauth_accounts (provider);
CREATE INDEX IF NOT EXISTS idx_oauth_accounts_user_id ON app.oauth_accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider_user_id ON app.oauth_accounts (provider_user_id);
CREATE INDEX IF NOT EXISTS idx_organization_members_organization_id ON app.organization_members (organization_id);
CREATE INDEX IF NOT EXISTS idx_organization_members_user_id ON app.organization_members (user_id);

-- 8. Verify schema
SELECT 'Users table columns:' as info;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'app' AND table_name = 'users'
ORDER BY ordinal_position;

SELECT 'OAuth accounts table columns:' as info;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
ORDER BY ordinal_position;

SELECT 'Organizations table columns:' as info;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'app' AND table_name = 'organizations'
ORDER BY ordinal_position;

SELECT 'Organization members table columns:' as info;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'app' AND table_name = 'organization_members'
ORDER BY ordinal_position;
