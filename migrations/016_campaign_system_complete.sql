-- =====================================================
-- COMPREHENSIVE CAMPAIGN SYSTEM DATABASE SCHEMA
-- Instructions 1-16 Implementation
-- =====================================================

-- Set search path to app schema (where users, organizations tables exist)
SET search_path TO app, public;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- DROP EXISTING TABLES IF THEY EXIST (SAFE MIGRATION)
-- =====================================================

-- Drop tables in reverse dependency order
DROP TABLE IF EXISTS admin_campaign_management CASCADE;
DROP TABLE IF EXISTS campaign_performance CASCADE;
DROP TABLE IF EXISTS campaign_links CASCADE;
DROP TABLE IF EXISTS credit_transactions CASCADE;
DROP TABLE IF EXISTS user_credits CASCADE;
DROP TABLE IF EXISTS campaign_templates CASCADE;
DROP TABLE IF EXISTS campaign_events CASCADE;
DROP TABLE IF EXISTS customer_segments CASCADE;
DROP TABLE IF EXISTS campaigns CASCADE;

-- Remove legacy helper functions that may exist from partial migrations
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN
        SELECT tg.tgname, n.nspname, c.relname
        FROM pg_trigger tg
        JOIN pg_class c ON tg.tgrelid = c.oid
        JOIN pg_namespace n ON c.relnamespace = n.oid
        WHERE tg.tgname IN ('trigger_generate_campaign_id', 'trigger_generate_link_code')
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', rec.tgname, rec.nspname, rec.relname);
    END LOOP;
END $$;

DROP FUNCTION IF EXISTS app.generate_campaign_id();
DROP FUNCTION IF EXISTS public.generate_campaign_id();
DROP FUNCTION IF EXISTS app.generate_campaign_id(VARCHAR);
DROP FUNCTION IF EXISTS public.generate_campaign_id(VARCHAR);
DROP FUNCTION IF EXISTS app.generate_link_code();
DROP FUNCTION IF EXISTS public.generate_link_code();

-- =====================================================
-- 1. CAMPAIGNS TABLE (Core Campaign Data)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    
    -- Basic Information (Instruction 7)
    campaign_id VARCHAR(50) UNIQUE NOT NULL, -- Auto-generated: BIZ-2025-01-15-001
    campaign_name VARCHAR(255) NOT NULL,
    campaign_title VARCHAR(255) NOT NULL,
    campaign_description TEXT,
    
    -- Reward Configuration (Instructions 8-9)
    reward_type VARCHAR(20) NOT NULL CHECK (reward_type IN ('no_discount', 'free_item', 'discount_price', 'discount_percentage')),
    reward_config JSONB NOT NULL DEFAULT '{}', -- Stores reward-specific configuration
    
    -- Campaign Validity (Instruction 11)
    validity_mode VARCHAR(10) NOT NULL CHECK (validity_mode IN ('present', 'future')) DEFAULT 'present',
    valid_up_to DATE,
    start_date DATE,
    end_date DATE,
    
    -- Contact Information (Instruction 12)
    display_contact_number BOOLEAN DEFAULT false,
    contact_country VARCHAR(10) DEFAULT 'USA',
    contact_number VARCHAR(20),
    
    -- Design & Preview Settings (Instructions 13-14)
    logo JSONB, -- {url, name, size, type, frame, position}
    banner_image JSONB, -- {url, name, size, type, position, scale, rotation}
    theme_color VARCHAR(7) DEFAULT '#1f746a',
    text_color VARCHAR(7) DEFAULT '#ffffff',
    
    -- Publishing Settings (Instruction 15)
    target_audience VARCHAR(10) NOT NULL CHECK (target_audience IN ('all', 'segments')) DEFAULT 'all',
    selected_segments TEXT[] DEFAULT '{}',
    sms_content TEXT,
    campaign_link VARCHAR(500),
    
    -- Credits System (Instruction 15)
    credits_used JSONB NOT NULL DEFAULT '{"sms": 0, "email": 0, "whatsapp": 0}',
    
    -- Campaign Status & Metadata
    status VARCHAR(20) NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'LIVE', 'SCHEDULED', 'COMPLETED', 'CANCELLED')) DEFAULT 'DRAFT',
    channels TEXT[] NOT NULL DEFAULT '{}', -- ['sms', 'email', 'whatsapp']
    primary_channel VARCHAR(10) NOT NULL CHECK (primary_channel IN ('sms', 'email', 'whatsapp')) DEFAULT 'email',
    
    -- Campaign Mode (Instruction 10)
    campaign_mode VARCHAR(10) CHECK (campaign_mode IN ('scratch', 'quickstart')),
    preloaded_reward_type VARCHAR(20),
    
    -- Performance Tracking
    performance JSONB NOT NULL DEFAULT '{"reach": 0, "clicks": 0, "ctr": 0, "conversions": 0}',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP WITH TIME ZONE

    -- Indexes will be added separately
);

-- =====================================================
-- 2. CUSTOMER SEGMENTS TABLE (Instruction 15)
-- =====================================================
CREATE TABLE IF NOT EXISTS customer_segments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    
    segment_id VARCHAR(20) NOT NULL, -- 'vip', 'loyal', 'promising', etc.
    segment_name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Customer count for this segment
    customer_count INTEGER DEFAULT 0,
    
    -- Segment criteria (can be expanded)
    criteria JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(organization_id, segment_id)
);

-- =====================================================
-- 3. CAMPAIGN EVENTS TABLE (Instructions 5-6)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    
    -- Event Information
    event_name VARCHAR(255) NOT NULL,
    event_description TEXT,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('calendar', 'custom', 'festival')),
    
    -- Date Configuration
    start_date DATE NOT NULL,
    end_date DATE,
    is_multi_day BOOLEAN DEFAULT false,
    
    -- Event Status
    is_active BOOLEAN DEFAULT true,
    is_recurring BOOLEAN DEFAULT false,

    -- Admin Management
    created_by UUID,
    is_admin_created BOOLEAN DEFAULT false,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP

    -- Foreign key constraints will be added separately
);

-- =====================================================
-- 4. CAMPAIGN TEMPLATES TABLE (Instructions 5-6)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    event_id UUID,
    
    -- Template Information
    template_name VARCHAR(255) NOT NULL,
    template_description TEXT,
    template_type VARCHAR(20) NOT NULL CHECK (template_type IN ('no_discount', 'free_item', 'discount_price', 'discount_percentage')),
    
    -- Template Content
    template_config JSONB NOT NULL DEFAULT '{}', -- Reward configuration
    design_config JSONB NOT NULL DEFAULT '{}', -- Logo, banner, colors
    
    -- Channel Support
    supported_channels TEXT[] NOT NULL DEFAULT '{}',
    
    -- Template Status
    is_active BOOLEAN DEFAULT true,
    is_admin_template BOOLEAN DEFAULT false,
    
    -- Usage Tracking
    usage_count INTEGER DEFAULT 0,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP

    -- Foreign key constraints will be added separately
);

-- =====================================================
-- 5. USER CREDITS TABLE (Instruction 15)
-- =====================================================
CREATE TABLE IF NOT EXISTS user_credits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    
    -- Credit Allocation
    sms_credits INTEGER NOT NULL DEFAULT 100,
    email_credits INTEGER NOT NULL DEFAULT 100,
    whatsapp_credits INTEGER NOT NULL DEFAULT 100,
    
    -- Credit Usage Tracking
    sms_used INTEGER NOT NULL DEFAULT 0,
    email_used INTEGER NOT NULL DEFAULT 0,
    whatsapp_used INTEGER NOT NULL DEFAULT 0,
    
    -- Credit Transactions
    total_sms_transactions INTEGER DEFAULT 0,
    total_email_transactions INTEGER DEFAULT 0,
    total_whatsapp_transactions INTEGER DEFAULT 0,
    
    -- Last Updated
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(user_id, organization_id)
    -- Foreign key constraints will be added separately
);

-- =====================================================
-- 6. CREDIT TRANSACTIONS TABLE (Instruction 15)
-- =====================================================
CREATE TABLE IF NOT EXISTS credit_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    campaign_id UUID,
    
    -- Transaction Details
    transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('debit', 'credit', 'refund')),
    channel VARCHAR(10) NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp')),
    amount INTEGER NOT NULL,
    
    -- Transaction Context
    description TEXT,
    metadata JSONB DEFAULT '{}',
    
    -- Balance After Transaction
    balance_after INTEGER NOT NULL,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP

    -- Foreign key constraints will be added separately
);

-- =====================================================
-- 7. CAMPAIGN LINKS TABLE (Instruction 16)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID NOT NULL,
    
    -- Link Information
    link_code VARCHAR(10) UNIQUE NOT NULL, -- 5-character code
    full_url VARCHAR(500) NOT NULL,
    link_type VARCHAR(10) NOT NULL CHECK (link_type IN ('reelo', 'custom')) DEFAULT 'reelo',
    
    -- Link Usage
    click_count INTEGER DEFAULT 0,
    last_clicked_at TIMESTAMP WITH TIME ZONE,
    
    -- QR Code
    qr_code_url VARCHAR(500),
    qr_code_downloaded_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP

    -- Foreign key constraints will be added separately
);

-- =====================================================
-- 8. CAMPAIGN PERFORMANCE TABLE (Performance Tracking)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_performance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID NOT NULL,
    
    -- Performance Metrics
    total_reach INTEGER DEFAULT 0,
    total_clicks INTEGER DEFAULT 0,
    total_conversions INTEGER DEFAULT 0,
    
    -- Channel-specific Performance
    sms_reach INTEGER DEFAULT 0,
    sms_clicks INTEGER DEFAULT 0,
    email_reach INTEGER DEFAULT 0,
    email_clicks INTEGER DEFAULT 0,
    whatsapp_reach INTEGER DEFAULT 0,
    whatsapp_clicks INTEGER DEFAULT 0,
    
    -- Calculated Metrics
    overall_ctr DECIMAL(5,2) DEFAULT 0.00, -- Click-through rate
    conversion_rate DECIMAL(5,2) DEFAULT 0.00,
    
    -- Performance Period
    performance_date DATE NOT NULL DEFAULT CURRENT_DATE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(campaign_id, performance_date)
    -- Foreign key constraints will be added separately
);

-- =====================================================
-- 9. ADMIN CAMPAIGN MANAGEMENT TABLE (Instruction 6)
-- =====================================================
CREATE TABLE IF NOT EXISTS admin_campaign_management (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_user_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    
    -- Management Actions
    action_type VARCHAR(20) NOT NULL CHECK (action_type IN ('event_created', 'event_updated', 'event_deleted', 'template_created', 'template_updated', 'template_deleted')),
    target_id UUID, -- ID of the event or template
    
    -- Action Details
    action_details JSONB DEFAULT '{}',
    
    -- Propagation Status
    propagated_to_users BOOLEAN DEFAULT false,
    propagated_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP

    -- Foreign key constraints will be added separately
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- Campaigns indexes
CREATE INDEX IF NOT EXISTS idx_campaigns_user_id ON campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_organization_id ON campaigns(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_campaign_id ON campaigns(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_created_at ON campaigns(created_at);
CREATE INDEX IF NOT EXISTS idx_campaigns_reward_type ON campaigns(reward_type);
CREATE INDEX IF NOT EXISTS idx_campaigns_channels ON campaigns USING GIN(channels);

-- Customer segments indexes
CREATE INDEX IF NOT EXISTS idx_customer_segments_organization_id ON customer_segments(organization_id);
CREATE INDEX IF NOT EXISTS idx_customer_segments_segment_id ON customer_segments(segment_id);

-- Campaign events indexes
CREATE INDEX IF NOT EXISTS idx_campaign_events_organization_id ON campaign_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaign_events_start_date ON campaign_events(start_date);
CREATE INDEX IF NOT EXISTS idx_campaign_events_end_date ON campaign_events(end_date);
CREATE INDEX IF NOT EXISTS idx_campaign_events_active ON campaign_events(is_active);

-- Campaign templates indexes
CREATE INDEX IF NOT EXISTS idx_campaign_templates_organization_id ON campaign_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_event_id ON campaign_templates(event_id);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_type ON campaign_templates(template_type);

-- User credits indexes
CREATE INDEX IF NOT EXISTS idx_user_credits_user_id ON user_credits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credits_organization_id ON user_credits(organization_id);

-- Credit transactions indexes
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_id ON credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_campaign_id ON credit_transactions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_created_at ON credit_transactions(created_at);

-- Campaign links indexes
CREATE INDEX IF NOT EXISTS idx_campaign_links_campaign_id ON campaign_links(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_links_link_code ON campaign_links(link_code);

-- Campaign performance indexes
CREATE INDEX IF NOT EXISTS idx_campaign_performance_campaign_id ON campaign_performance(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_performance_date ON campaign_performance(performance_date);

-- Admin campaign management indexes
CREATE INDEX IF NOT EXISTS idx_admin_campaign_management_admin_user_id ON admin_campaign_management(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_campaign_management_organization_id ON admin_campaign_management(organization_id);
CREATE INDEX IF NOT EXISTS idx_admin_campaign_management_created_at ON admin_campaign_management(created_at);

-- =====================================================
-- FOREIGN KEY CONSTRAINTS (Added safely after table creation)
-- =====================================================

-- Campaigns table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_user_id_fkey') THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_organization_id_fkey') THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Customer segments table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_segments_organization_id_fkey') THEN
        ALTER TABLE customer_segments ADD CONSTRAINT customer_segments_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Campaign events table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_events_organization_id_fkey') THEN
        ALTER TABLE campaign_events ADD CONSTRAINT campaign_events_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_events_created_by_fkey') THEN
        ALTER TABLE campaign_events ADD CONSTRAINT campaign_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id);
    END IF;
END $$;

-- Campaign templates table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_templates_organization_id_fkey') THEN
        ALTER TABLE campaign_templates ADD CONSTRAINT campaign_templates_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_templates_event_id_fkey') THEN
        ALTER TABLE campaign_templates ADD CONSTRAINT campaign_templates_event_id_fkey FOREIGN KEY (event_id) REFERENCES campaign_events(id) ON DELETE CASCADE;
    END IF;
END $$;

-- User credits table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_credits_user_id_fkey') THEN
        ALTER TABLE user_credits ADD CONSTRAINT user_credits_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_credits_organization_id_fkey') THEN
        ALTER TABLE user_credits ADD CONSTRAINT user_credits_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Credit transactions table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_transactions_user_id_fkey') THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_transactions_organization_id_fkey') THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_transactions_campaign_id_fkey') THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Campaign links table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_links_campaign_id_fkey') THEN
        ALTER TABLE campaign_links ADD CONSTRAINT campaign_links_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Campaign performance table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_performance_campaign_id_fkey') THEN
        ALTER TABLE campaign_performance ADD CONSTRAINT campaign_performance_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Admin campaign management table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admin_campaign_management_admin_user_id_fkey') THEN
        ALTER TABLE admin_campaign_management ADD CONSTRAINT admin_campaign_management_admin_user_id_fkey FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admin_campaign_management_organization_id_fkey') THEN
        ALTER TABLE admin_campaign_management ADD CONSTRAINT admin_campaign_management_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- =====================================================
-- FUNCTIONS AND TRIGGERS
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at (with IF NOT EXISTS checks)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_campaigns_updated_at') THEN
        CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_customer_segments_updated_at') THEN
        CREATE TRIGGER update_customer_segments_updated_at BEFORE UPDATE ON customer_segments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_campaign_events_updated_at') THEN
        CREATE TRIGGER update_campaign_events_updated_at BEFORE UPDATE ON campaign_events FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_campaign_templates_updated_at') THEN
        CREATE TRIGGER update_campaign_templates_updated_at BEFORE UPDATE ON campaign_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_campaign_links_updated_at') THEN
        CREATE TRIGGER update_campaign_links_updated_at BEFORE UPDATE ON campaign_links FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_campaign_performance_updated_at') THEN
        CREATE TRIGGER update_campaign_performance_updated_at BEFORE UPDATE ON campaign_performance FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Function to generate unique campaign ID
CREATE OR REPLACE FUNCTION generate_campaign_id(user_initials VARCHAR(3) DEFAULT 'BIZ')
RETURNS VARCHAR(50) AS $$
DECLARE
    today DATE := CURRENT_DATE;
    year_part VARCHAR(4);
    month_part VARCHAR(2);
    day_part VARCHAR(2);
    sequential_number INTEGER;
    campaign_id VARCHAR(50);
BEGIN
    -- Extract date parts
    year_part := EXTRACT(YEAR FROM today)::VARCHAR;
    month_part := LPAD(EXTRACT(MONTH FROM today)::VARCHAR, 2, '0');
    day_part := LPAD(EXTRACT(DAY FROM today)::VARCHAR, 2, '0');
    
    -- Get next sequential number for today
    SELECT COALESCE(MAX(
        CASE 
            WHEN campaign_id ~ ('^' || user_initials || '-' || year_part || '-' || month_part || '-' || day_part || '-')
            THEN CAST(RIGHT(campaign_id, 3) AS INTEGER)
            ELSE 0
        END
    ), 0) + 1
    INTO sequential_number
    FROM campaigns
    WHERE campaign_id LIKE user_initials || '-' || year_part || '-' || month_part || '-' || day_part || '-%';
    
    -- Format campaign ID
    campaign_id := user_initials || '-' || year_part || '-' || month_part || '-' || day_part || '-' || LPAD(sequential_number::VARCHAR, 3, '0');
    
    RETURN campaign_id;
END;
$$ LANGUAGE plpgsql;

-- Function to generate unique link code
CREATE OR REPLACE FUNCTION generate_link_code()
RETURNS VARCHAR(10) AS $$
DECLARE
    link_code VARCHAR(10);
    code_exists BOOLEAN;
BEGIN
    LOOP
        -- Generate random 5-character code
        link_code := UPPER(substring(md5(random()::text) from 1 for 5));
        
        -- Check if code already exists
        SELECT EXISTS(SELECT 1 FROM campaign_links cl WHERE cl.link_code = link_code) INTO code_exists;
        
        EXIT WHEN NOT code_exists;
    END LOOP;
    
    RETURN link_code;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- INITIAL DATA SETUP
-- =====================================================

-- Insert default customer segments
INSERT INTO customer_segments (organization_id, segment_id, segment_name, description) 
SELECT 
    o.id,
    segment_data.segment_id,
    segment_data.segment_name,
    segment_data.description
FROM organizations o
CROSS JOIN (
    VALUES 
        ('vip', 'VIP', 'High-value customers'),
        ('loyal', 'Loyal', 'Regular repeat customers'),
        ('promising', 'Promising', 'Showing growth potential'),
        ('new', 'New', 'Recently acquired customers'),
        ('at_risk', 'At Risk', 'Declining engagement'),
        ('need_attention', 'Need Attention', 'Requires re-engagement'),
        ('about_to_sleep', 'About to Sleep', 'Reducing activity'),
        ('potential_loyalist', 'Potential Loyalist', 'Could become loyal'),
        ('cant_lose', 'Can''t Lose', 'Critical to retain'),
        ('lost', 'Lost', 'Inactive customers')
) AS segment_data(segment_id, segment_name, description)
WHERE NOT EXISTS (
    SELECT 1 FROM customer_segments cs 
    WHERE cs.organization_id = o.id 
    AND cs.segment_id = segment_data.segment_id
);

-- Initialize user credits for existing users
INSERT INTO user_credits (user_id, organization_id, sms_credits, email_credits, whatsapp_credits)
SELECT 
    u.id,
    u.organization_id,
    100,
    100,
    100
FROM users u
WHERE NOT EXISTS (
    SELECT 1 FROM user_credits uc 
    WHERE uc.user_id = u.id 
    AND uc.organization_id = u.organization_id
);
-- COMMENTS
-- =====================================================

COMMENT ON TABLE campaigns IS 'Core campaigns table storing all campaign data from Instructions 1-16';
COMMENT ON TABLE customer_segments IS 'Customer segmentation data for targeted campaigns';
COMMENT ON TABLE campaign_events IS 'Festival and custom events for campaign templates';
COMMENT ON TABLE campaign_templates IS 'Reusable campaign templates for events';
COMMENT ON TABLE user_credits IS 'User credit allocation and usage tracking';
COMMENT ON TABLE credit_transactions IS 'Detailed credit transaction history';
COMMENT ON TABLE campaign_links IS 'Unique campaign links and QR code management';
COMMENT ON TABLE campaign_performance IS 'Campaign performance metrics tracking';
COMMENT ON TABLE admin_campaign_management IS 'Admin actions for campaign management';

COMMENT ON FUNCTION generate_campaign_id(character varying) IS 'Generates unique campaign IDs in format: BIZ-YYYY-MM-DD-XXX';
COMMENT ON FUNCTION generate_link_code() IS 'Generates unique 5-character link codes for campaigns';
