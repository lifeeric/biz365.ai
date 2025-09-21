-- Create Google Business Accounts table
CREATE TABLE IF NOT EXISTS app.google_business_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    google_account_id VARCHAR(255) NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure one Google Business account per organization
    UNIQUE(organization_id)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_google_business_accounts_org_id 
ON app.google_business_accounts(organization_id);

-- Create index for token expiration checks
CREATE INDEX IF NOT EXISTS idx_google_business_accounts_token_expires 
ON app.google_business_accounts(token_expires_at);

-- Add RLS policies
ALTER TABLE app.google_business_accounts ENABLE ROW LEVEL SECURITY;

-- Drop existing policy if it exists
DROP POLICY IF EXISTS google_business_accounts_org_policy ON app.google_business_accounts;

-- Policy: Users can only access their organization's Google Business accounts
CREATE POLICY google_business_accounts_org_policy ON app.google_business_accounts
    FOR ALL
    USING (
        organization_id IN (
            SELECT o.id 
            FROM app.organizations o 
            WHERE o.id = organization_id
        )
    );

-- Add comments
COMMENT ON TABLE app.google_business_accounts IS 'Stores Google Business Profile OAuth tokens and account information';
COMMENT ON COLUMN app.google_business_accounts.organization_id IS 'Reference to the organization that owns this Google Business account';
COMMENT ON COLUMN app.google_business_accounts.google_account_id IS 'Google Business Profile account ID';
COMMENT ON COLUMN app.google_business_accounts.account_name IS 'Human-readable name for the Google Business account';
COMMENT ON COLUMN app.google_business_accounts.access_token IS 'OAuth access token for Google Business Profile API';
COMMENT ON COLUMN app.google_business_accounts.refresh_token IS 'OAuth refresh token for Google Business Profile API';
COMMENT ON COLUMN app.google_business_accounts.token_expires_at IS 'When the access token expires';
