-- Migration: Add webhook and business events tables
-- Description: Tables for storing Google Business Profile webhook events and business events

-- Create webhook_events table
CREATE TABLE IF NOT EXISTS app.webhook_events (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    received_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create business_events table for processed events
CREATE TABLE IF NOT EXISTS app.business_events (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_webhook_events_org_id ON app.webhook_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON app.webhook_events(event_type);
CREATE INDEX IF NOT EXISTS idx_webhook_events_received_at ON app.webhook_events(received_at);

CREATE INDEX IF NOT EXISTS idx_business_events_org_id ON app.business_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_business_events_type ON app.business_events(event_type);
CREATE INDEX IF NOT EXISTS idx_business_events_created_at ON app.business_events(created_at);

-- Add RLS policies
ALTER TABLE app.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.business_events ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS webhook_events_org_policy ON app.webhook_events;
DROP POLICY IF EXISTS business_events_org_policy ON app.business_events;

-- Create RLS policies
CREATE POLICY webhook_events_org_policy ON app.webhook_events
    FOR ALL TO app_role
    USING (organization_id IN (
        SELECT o.id FROM app.organizations o
        JOIN app.user_organizations uo ON o.id = uo.organization_id
        JOIN app.users u ON uo.user_id = u.id
        WHERE u.id = auth.uid()
    ));

CREATE POLICY business_events_org_policy ON app.business_events
    FOR ALL TO app_role
    USING (organization_id IN (
        SELECT o.id FROM app.organizations o
        JOIN app.user_organizations uo ON o.id = uo.organization_id
        JOIN app.users u ON uo.user_id = u.id
        WHERE u.id = auth.uid()
    ));

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON app.webhook_events TO app_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.business_events TO app_role;
GRANT USAGE, SELECT ON SEQUENCE app.webhook_events_id_seq TO app_role;
GRANT USAGE, SELECT ON SEQUENCE app.business_events_id_seq TO app_role;
