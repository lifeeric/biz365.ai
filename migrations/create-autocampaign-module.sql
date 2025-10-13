-- AutoCampaign Module Database Schema
-- Creates tables for automated campaign management with draft and history tracking

-- AutoCampaign Drafts Table
CREATE TABLE IF NOT EXISTS app.autocampaign_drafts (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL,
    user_id UUID NOT NULL,
    autocampaign_id VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('birthday', 'anniversary', 'data_collection', 'custom')),
    offer_mode VARCHAR(50) NOT NULL CHECK (offer_mode IN ('wishing_only', 'loyalty_incentive', 'discount', 'free_item')),
    
    -- Audience Configuration
    audience_criteria JSONB NOT NULL DEFAULT '{}',
    audience_count INTEGER DEFAULT 0,
    audience_snapshot JSONB DEFAULT '[]',
    
    -- Channel Configuration
    channels JSONB NOT NULL DEFAULT '[]',
    channel_config JSONB NOT NULL DEFAULT '{}',
    
    -- Content Configuration
    content_config JSONB NOT NULL DEFAULT '{}',
    template_config JSONB NOT NULL DEFAULT '{}',
    
    -- Offer Configuration
    loyalty_points INTEGER DEFAULT 0,
    discount_config JSONB DEFAULT '{}',
    free_item_config JSONB DEFAULT '{}',
    
    -- Scheduling Configuration
    schedule_config JSONB NOT NULL DEFAULT '{}',
    is_automated BOOLEAN DEFAULT false,
    recurrence_config JSONB DEFAULT '{}',
    
    -- Status and Metadata
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'ready', 'error')),
    validation_errors JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_autocampaign_drafts_org FOREIGN KEY (organization_id) REFERENCES app.organizations(id),
    CONSTRAINT fk_autocampaign_drafts_user FOREIGN KEY (user_id) REFERENCES app.users(id)
);

-- AutoCampaign History Table
CREATE TABLE IF NOT EXISTS app.autocampaign_history (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL,
    user_id UUID NOT NULL,
    autocampaign_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    offer_mode VARCHAR(50) NOT NULL,
    
    -- Execution Details
    execution_status VARCHAR(50) NOT NULL CHECK (execution_status IN ('scheduled', 'running', 'completed', 'failed', 'cancelled')),
    execution_started_at TIMESTAMP,
    execution_completed_at TIMESTAMP,
    
    -- Audience and Delivery
    target_audience_count INTEGER DEFAULT 0,
    successful_deliveries INTEGER DEFAULT 0,
    failed_deliveries INTEGER DEFAULT 0,
    delivery_details JSONB DEFAULT '[]',
    
    -- Channel Performance
    channel_performance JSONB DEFAULT '{}',
    
    -- Loyalty and Offers
    loyalty_points_issued INTEGER DEFAULT 0,
    loyalty_recipients JSONB DEFAULT '[]',
    offer_redemptions JSONB DEFAULT '[]',
    
    -- Results and Analytics
    response_rate DECIMAL(5,2) DEFAULT 0.00,
    engagement_metrics JSONB DEFAULT '{}',
    outcome_summary TEXT,
    
    -- Configuration Snapshot
    config_snapshot JSONB NOT NULL,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_autocampaign_history_org FOREIGN KEY (organization_id) REFERENCES app.organizations(id),
    CONSTRAINT fk_autocampaign_history_user FOREIGN KEY (user_id) REFERENCES app.users(id)
);

-- AutoCampaign Templates Table
CREATE TABLE IF NOT EXISTS app.autocampaign_templates (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL,
    user_id UUID NOT NULL,
    template_name VARCHAR(255) NOT NULL,
    template_type VARCHAR(50) NOT NULL CHECK (template_type IN ('birthday', 'anniversary', 'data_collection')),
    
    -- Template Configuration
    content_template JSONB NOT NULL,
    channel_template JSONB NOT NULL,
    offer_template JSONB DEFAULT '{}',
    schedule_template JSONB DEFAULT '{}',
    
    -- Template Metadata
    is_default BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    usage_count INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_autocampaign_templates_org FOREIGN KEY (organization_id) REFERENCES app.organizations(id),
    CONSTRAINT fk_autocampaign_templates_user FOREIGN KEY (user_id) REFERENCES app.users(id)
);

-- AutoCampaign Settings Table
CREATE TABLE IF NOT EXISTS app.autocampaign_settings (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL,
    user_id UUID NOT NULL,
    
    -- Global Settings
    always_wish_birthdays BOOLEAN DEFAULT true,
    always_wish_anniversaries BOOLEAN DEFAULT true,
    default_loyalty_points INTEGER DEFAULT 10,
    default_channels JSONB DEFAULT '["email"]',
    
    -- Automation Settings
    auto_execution_enabled BOOLEAN DEFAULT true,
    execution_time_offset INTEGER DEFAULT 0, -- minutes before/after target time
    retry_failed_deliveries BOOLEAN DEFAULT true,
    max_retry_attempts INTEGER DEFAULT 3,
    
    -- Notification Settings
    notify_on_completion BOOLEAN DEFAULT true,
    notify_on_failure BOOLEAN DEFAULT true,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_autocampaign_settings_org FOREIGN KEY (organization_id) REFERENCES app.organizations(id),
    CONSTRAINT fk_autocampaign_settings_user FOREIGN KEY (user_id) REFERENCES app.users(id),
    CONSTRAINT unique_autocampaign_settings UNIQUE (organization_id, user_id)
);

-- AutoCampaign Execution Logs Table
CREATE TABLE IF NOT EXISTS app.autocampaign_execution_logs (
    id SERIAL PRIMARY KEY,
    organization_id UUID NOT NULL,
    autocampaign_history_id INTEGER NOT NULL,
    
    -- Execution Details
    execution_step VARCHAR(100) NOT NULL,
    step_status VARCHAR(50) NOT NULL CHECK (step_status IN ('started', 'completed', 'failed', 'skipped')),
    step_details JSONB DEFAULT '{}',
    error_message TEXT,
    
    -- Performance Metrics
    execution_time_ms INTEGER,
    records_processed INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_autocampaign_execution_logs_org FOREIGN KEY (organization_id) REFERENCES app.organizations(id),
    CONSTRAINT fk_autocampaign_execution_logs_history FOREIGN KEY (autocampaign_history_id) REFERENCES app.autocampaign_history(id)
);

-- Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_autocampaign_drafts_org_user ON app.autocampaign_drafts(organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_autocampaign_drafts_status ON app.autocampaign_drafts(status);
CREATE INDEX IF NOT EXISTS idx_autocampaign_drafts_type ON app.autocampaign_drafts(type);
CREATE INDEX IF NOT EXISTS idx_autocampaign_drafts_created ON app.autocampaign_drafts(created_at);

CREATE INDEX IF NOT EXISTS idx_autocampaign_history_org_user ON app.autocampaign_history(organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_autocampaign_history_status ON app.autocampaign_history(execution_status);
CREATE INDEX IF NOT EXISTS idx_autocampaign_history_type ON app.autocampaign_history(type);
CREATE INDEX IF NOT EXISTS idx_autocampaign_history_created ON app.autocampaign_history(created_at);

CREATE INDEX IF NOT EXISTS idx_autocampaign_templates_org_user ON app.autocampaign_templates(organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_autocampaign_templates_type ON app.autocampaign_templates(template_type);

CREATE INDEX IF NOT EXISTS idx_autocampaign_execution_logs_history ON app.autocampaign_execution_logs(autocampaign_history_id);
CREATE INDEX IF NOT EXISTS idx_autocampaign_execution_logs_created ON app.autocampaign_execution_logs(created_at);

-- Function to generate AutoCampaign ID
CREATE OR REPLACE FUNCTION generate_autocampaign_id()
RETURNS TEXT AS $$
DECLARE
    prefix TEXT := 'AC';
    date_part TEXT := TO_CHAR(NOW(), 'YYYYMMDD');
    sequence_part TEXT;
    full_id TEXT;
BEGIN
    -- Get next sequence number for today
    SELECT COALESCE(MAX(CAST(SUBSTRING(autocampaign_id FROM LENGTH(prefix) + LENGTH(date_part) + 1) AS INTEGER)), 0) + 1
    INTO sequence_part
    FROM app.autocampaign_drafts
    WHERE autocampaign_id LIKE prefix || date_part || '%';
    
    -- Format sequence part with leading zeros
    sequence_part := LPAD(sequence_part::TEXT, 3, '0');
    
    -- Combine all parts
    full_id := prefix || date_part || sequence_part;
    
    RETURN full_id;
END;
$$ LANGUAGE plpgsql;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_autocampaign_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER trigger_autocampaign_drafts_updated_at
    BEFORE UPDATE ON app.autocampaign_drafts
    FOR EACH ROW
    EXECUTE FUNCTION update_autocampaign_updated_at();

CREATE TRIGGER trigger_autocampaign_history_updated_at
    BEFORE UPDATE ON app.autocampaign_history
    FOR EACH ROW
    EXECUTE FUNCTION update_autocampaign_updated_at();

CREATE TRIGGER trigger_autocampaign_templates_updated_at
    BEFORE UPDATE ON app.autocampaign_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_autocampaign_updated_at();

CREATE TRIGGER trigger_autocampaign_settings_updated_at
    BEFORE UPDATE ON app.autocampaign_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_autocampaign_updated_at();

-- Comments for documentation
COMMENT ON TABLE app.autocampaign_drafts IS 'Draft AutoCampaigns that are being configured but not yet executed';
COMMENT ON TABLE app.autocampaign_history IS 'Historical record of all executed AutoCampaigns with results and analytics';
COMMENT ON TABLE app.autocampaign_templates IS 'Reusable templates for different types of AutoCampaigns';
COMMENT ON TABLE app.autocampaign_settings IS 'Global settings and preferences for AutoCampaign automation';
COMMENT ON TABLE app.autocampaign_execution_logs IS 'Detailed execution logs for debugging and monitoring AutoCampaign runs';

COMMENT ON FUNCTION generate_autocampaign_id() IS 'Generates unique AutoCampaign IDs in format ACYYYYMMDDXXX';
COMMENT ON FUNCTION update_autocampaign_updated_at() IS 'Updates the updated_at timestamp when records are modified';
