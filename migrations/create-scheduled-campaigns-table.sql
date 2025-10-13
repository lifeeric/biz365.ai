-- Migration: Create Scheduled Campaigns Table
-- This table stores campaigns scheduled for future execution

CREATE TABLE IF NOT EXISTS app.scheduled_campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID NOT NULL REFERENCES app.campaigns(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    
    -- Campaign Information
    campaign_name VARCHAR(255) NOT NULL,
    scheduled_time TIMESTAMP WITH TIME ZONE NOT NULL,
    channels JSONB NOT NULL DEFAULT '[]', -- Array of channels: ['sms', 'email', 'whatsapp']
    
    -- Execution Status
    status VARCHAR(20) NOT NULL CHECK (status IN ('scheduled', 'executing', 'completed', 'cancelled', 'failed')) DEFAULT 'scheduled',
    campaign_data JSONB NOT NULL DEFAULT '{}', -- Full campaign data for execution
    execution_log TEXT, -- Log of execution results
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_scheduled_campaigns_organization ON app.scheduled_campaigns(organization_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_campaigns_user ON app.scheduled_campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_campaigns_scheduled_time ON app.scheduled_campaigns(scheduled_time);
CREATE INDEX IF NOT EXISTS idx_scheduled_campaigns_status ON app.scheduled_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_scheduled_campaigns_campaign_id ON app.scheduled_campaigns(campaign_id);

-- Add festival and template references to campaigns table
ALTER TABLE app.campaigns 
ADD COLUMN IF NOT EXISTS festival_id UUID REFERENCES app.campaign_events(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES app.campaign_templates(id) ON DELETE SET NULL;

-- Create indexes for festival integration
CREATE INDEX IF NOT EXISTS idx_campaigns_festival_id ON app.campaigns(festival_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_template_id ON app.campaigns(template_id);

-- Create campaign templates table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.campaign_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES app.campaign_events(id) ON DELETE CASCADE,
    template_name VARCHAR(255) NOT NULL,
    template_description TEXT,
    campaign_type VARCHAR(20) NOT NULL CHECK (campaign_type IN ('no_discount', 'free_item', 'discount_price', 'discount_percentage')),
    reward_config JSONB NOT NULL DEFAULT '{}',
    channels JSONB NOT NULL DEFAULT '[]', -- Array of channels
    image_url VARCHAR(500),
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for campaign templates
CREATE INDEX IF NOT EXISTS idx_campaign_templates_event_id ON app.campaign_templates(event_id);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_campaign_type ON app.campaign_templates(campaign_type);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_is_default ON app.campaign_templates(is_default);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to scheduled_campaigns table
DROP TRIGGER IF EXISTS update_scheduled_campaigns_updated_at ON app.scheduled_campaigns;
CREATE TRIGGER update_scheduled_campaigns_updated_at
    BEFORE UPDATE ON app.scheduled_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Apply trigger to campaign_templates table
DROP TRIGGER IF EXISTS update_campaign_templates_updated_at ON app.campaign_templates;
CREATE TRIGGER update_campaign_templates_updated_at
    BEFORE UPDATE ON app.campaign_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert sample festival templates
INSERT INTO app.campaign_templates (event_id, template_name, template_description, campaign_type, reward_config, channels, is_default) VALUES
-- These will be linked to actual festival events created by admin
('00000000-0000-0000-0000-000000000000', 'Festival Special Offer', 'Special discount for festival celebration', 'discount_percentage', '{"value": 20, "min_purchase": 0}', '["sms", "email"]', true),
('00000000-0000-0000-0000-000000000000', 'Festival Free Item', 'Free item with festival purchase', 'free_item', '{"item": "dessert", "min_purchase": 15}', '["sms", "email", "whatsapp"]', true),
('00000000-0000-0000-0000-000000000000', 'Festival Announcement', 'Festival event announcement', 'no_discount', '{}', '["sms", "email"]', true)
ON CONFLICT DO NOTHING;

-- Create view for upcoming festivals with templates
CREATE OR REPLACE VIEW app.upcoming_festivals_with_templates AS
SELECT 
    ce.id as festival_id,
    ce.event_name as festival_name,
    ce.description as festival_description,
    ce.start_date as festival_date,
    ce.end_date as festival_end_date,
    ce.event_type as festival_type,
    ce.is_active as is_active,
    ce.created_at as festival_created_at,
    COALESCE(
        json_agg(
            json_build_object(
                'id', ct.id,
                'templateName', ct.template_name,
                'templateDescription', ct.template_description,
                'campaignType', ct.campaign_type,
                'rewardConfig', ct.reward_config,
                'channels', ct.channels,
                'imageUrl', ct.image_url,
                'isDefault', ct.is_default
            )
        ) FILTER (WHERE ct.id IS NOT NULL),
        '[]'::json
    ) as campaign_templates
FROM app.campaign_events ce
LEFT JOIN app.campaign_templates ct ON ce.id = ct.event_id
WHERE ce.start_date >= CURRENT_DATE
    AND ce.is_active = true
GROUP BY ce.id, ce.event_name, ce.description, ce.start_date, ce.end_date, ce.event_type, ce.is_active, ce.created_at
ORDER BY ce.start_date ASC;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON app.scheduled_campaigns TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.campaign_templates TO biz365_user;
GRANT SELECT ON app.upcoming_festivals_with_templates TO biz365_user;

-- Add comments for documentation
COMMENT ON TABLE app.scheduled_campaigns IS 'Stores campaigns scheduled for future execution with automatic triggering';
COMMENT ON TABLE app.campaign_templates IS 'Templates for festival campaigns that can be customized';
COMMENT ON VIEW app.upcoming_festivals_with_templates IS 'View of upcoming festivals with their associated campaign templates';

COMMENT ON COLUMN app.scheduled_campaigns.scheduled_time IS 'Exact timestamp when campaign should be executed';
COMMENT ON COLUMN app.scheduled_campaigns.channels IS 'Array of communication channels: sms, email, whatsapp';
COMMENT ON COLUMN app.scheduled_campaigns.status IS 'Execution status: scheduled, executing, completed, cancelled, failed';
COMMENT ON COLUMN app.scheduled_campaigns.campaign_data IS 'Complete campaign data needed for execution';
COMMENT ON COLUMN app.scheduled_campaigns.execution_log IS 'Log of execution results and any errors';
