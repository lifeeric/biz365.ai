-- OAuth Error Tracking Table
-- This table tracks OAuth authentication errors for debugging and monitoring

CREATE TABLE IF NOT EXISTS app.oauth_errors (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider text NOT NULL CHECK (provider IN ('google', 'apple')),
  error_code text NOT NULL,
  error_description text,
  error_uri text,
  state text,
  client_ip inet,
  user_agent text,
  request_params jsonb,
  response_data jsonb,
  user_id uuid REFERENCES app.users(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES app.organizations(id) ON DELETE SET NULL,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES app.users(id) ON DELETE SET NULL,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_oauth_errors_provider ON app.oauth_errors(provider);
CREATE INDEX IF NOT EXISTS idx_oauth_errors_error_code ON app.oauth_errors(error_code);
CREATE INDEX IF NOT EXISTS idx_oauth_errors_created_at ON app.oauth_errors(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_oauth_errors_resolved ON app.oauth_errors(resolved);
CREATE INDEX IF NOT EXISTS idx_oauth_errors_user_id ON app.oauth_errors(user_id);
CREATE INDEX IF NOT EXISTS idx_oauth_errors_org_id ON app.oauth_errors(organization_id);

-- Trigger for updated_at
CREATE TRIGGER trg_oauth_errors_touch 
  BEFORE UPDATE ON app.oauth_errors
  FOR EACH ROW 
  EXECUTE PROCEDURE app.touch_updated_at();

-- Add missing columns to users table for OAuth tracking
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS login_count int NOT NULL DEFAULT 0;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS oauth_providers text[] DEFAULT '{}';

-- Add missing columns to organizations table
ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS oauth_settings jsonb NOT NULL DEFAULT '{}';
ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS allowed_oauth_providers text[] DEFAULT '{"google", "apple"}';

-- Create organization_members table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.organization_members (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
  invited_by uuid REFERENCES app.users(id) ON DELETE SET NULL,
  invited_at timestamptz,
  joined_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, user_id)
);

-- Indexes for organization_members
CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON app.organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON app.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_status ON app.organization_members(status);

-- Trigger for updated_at
CREATE TRIGGER trg_org_members_touch 
  BEFORE UPDATE ON app.organization_members
  FOR EACH ROW 
  EXECUTE PROCEDURE app.touch_updated_at();
