-- Magic QR Tables
-- Smart QR codes for customer acquisition, campaigns, loyalty, and promotions

-- QR Codes (the actual QR code entities)
CREATE TABLE IF NOT EXISTS app.qr_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    -- QR Details
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL, -- URL-friendly identifier
    objective VARCHAR(100) NOT NULL CHECK (objective IN ('acquire', 'business_card', 'event', 'social', 'loyalty', 'feedback', 'menu', 'wifi')),
    
    -- Target Configuration
    target_type VARCHAR(50) NOT NULL CHECK (target_type IN ('url', 'landing_page', 'whatsapp', 'form', 'text', 'vcard')),
    target_value TEXT NOT NULL, -- URL, phone number, or serialized data
    
    -- Data Collection
    collection_method VARCHAR(50) CHECK (collection_method IN ('whatsapp', 'landing_page', 'form')),
    form_fields JSONB, -- Custom form fields configuration
    
    -- Reward Configuration
    reward_enabled BOOLEAN DEFAULT false,
    reward_type VARCHAR(50) CHECK (reward_type IN ('discount', 'points', 'freebie', 'coupon')),
    reward_value JSONB, -- {"type": "percentage", "amount": 10}
    reward_expiry_days INTEGER,
    
    -- Communication Settings
    communication_channels TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[], -- ['whatsapp', 'sms', 'email']
    auto_message_enabled BOOLEAN DEFAULT false,
    auto_message_template_id UUID,
    
    -- Branding
    theme_color VARCHAR(7) DEFAULT '#000000',
    logo_url TEXT,
    custom_message TEXT,
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'inactive', 'expired')),
    activated_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    
    -- QR Code Image
    qr_image_url TEXT,
    qr_format VARCHAR(10) DEFAULT 'png' CHECK (qr_format IN ('png', 'svg', 'pdf')),
    qr_size INTEGER DEFAULT 512,
    
    -- Analytics Counters
    scan_count INTEGER DEFAULT 0,
    unique_scan_count INTEGER DEFAULT 0,
    conversion_count INTEGER DEFAULT 0, -- customers captured
    
    -- Metadata
    created_by UUID REFERENCES app.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, slug)
);

DO $$
BEGIN
    IF to_regclass('app.whatsapp_templates') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.constraint_column_usage ccu
            JOIN information_schema.table_constraints tc
              ON ccu.constraint_name = tc.constraint_name
             AND ccu.constraint_schema = tc.constraint_schema
            WHERE ccu.table_schema = 'app'
              AND ccu.table_name = 'qr_codes'
              AND ccu.column_name = 'auto_message_template_id'
              AND tc.constraint_type = 'FOREIGN KEY'
        ) THEN
            EXECUTE 'ALTER TABLE app.qr_codes ADD CONSTRAINT qr_codes_auto_message_template_fk FOREIGN KEY (auto_message_template_id) REFERENCES app.whatsapp_templates(id)';
        END IF;
    ELSE
        RAISE NOTICE 'app.whatsapp_templates table not present; skipping auto_message_template_id foreign key for qr_codes';
    END IF;
END $$;


-- QR Scans (track each scan event)
CREATE TABLE IF NOT EXISTS app.qr_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    qr_code_id UUID NOT NULL REFERENCES app.qr_codes(id) ON DELETE CASCADE,
    
    -- Scan Details
    customer_id UUID REFERENCES app.customers(id), -- NULL until customer is captured
    
    -- Device & Location
    ip_address VARCHAR(45),
    user_agent TEXT,
    device_type VARCHAR(50), -- 'mobile', 'tablet', 'desktop'
    browser VARCHAR(100),
    os VARCHAR(100),
    
    -- Geolocation
    country VARCHAR(100),
    city VARCHAR(100),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    
    -- Conversion Tracking
    converted BOOLEAN DEFAULT false,
    converted_at TIMESTAMPTZ,
    conversion_value DECIMAL(10, 2), -- if applicable
    
    -- Referrer
    referrer TEXT,
    utm_source VARCHAR(255),
    utm_medium VARCHAR(255),
    utm_campaign VARCHAR(255),
    
    -- Session
    session_id VARCHAR(255),
    
    scanned_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- QR Analytics (aggregated daily data)
CREATE TABLE IF NOT EXISTS app.qr_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    qr_code_id UUID NOT NULL REFERENCES app.qr_codes(id) ON DELETE CASCADE,
    
    date DATE NOT NULL,
    
    -- Metrics
    total_scans INTEGER DEFAULT 0,
    unique_scans INTEGER DEFAULT 0,
    conversions INTEGER DEFAULT 0,
    conversion_rate DECIMAL(5, 2), -- percentage
    
    -- Revenue Impact
    total_revenue DECIMAL(10, 2) DEFAULT 0,
    avg_order_value DECIMAL(10, 2),
    
    -- Device Breakdown
    mobile_scans INTEGER DEFAULT 0,
    desktop_scans INTEGER DEFAULT 0,
    tablet_scans INTEGER DEFAULT 0,
    
    -- Top Locations (JSON)
    top_countries JSONB, -- [{"country": "India", "count": 45}, ...]
    top_cities JSONB,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, qr_code_id, date)
);

-- QR Templates (pre-configured QR types)
CREATE TABLE IF NOT EXISTS app.qr_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    name VARCHAR(255) NOT NULL,
    objective VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50), -- emoji or icon name
    
    -- Default Configuration
    default_config JSONB, -- Default settings for this template
    
    -- Examples
    examples TEXT[],
    
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(name)
);

-- QR Campaigns (group QR codes for campaigns)
CREATE TABLE IF NOT EXISTS app.qr_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    start_date DATE NOT NULL,
    end_date DATE,
    
    goal_type VARCHAR(50) CHECK (goal_type IN ('scans', 'conversions', 'revenue')),
    goal_value INTEGER,
    
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
    
    created_by UUID REFERENCES app.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Link QR codes to campaigns
CREATE TABLE IF NOT EXISTS app.qr_campaign_codes (
    campaign_id UUID NOT NULL REFERENCES app.qr_campaigns(id) ON DELETE CASCADE,
    qr_code_id UUID NOT NULL REFERENCES app.qr_codes(id) ON DELETE CASCADE,
    
    added_at TIMESTAMPTZ DEFAULT NOW(),
    
    PRIMARY KEY (campaign_id, qr_code_id)
);

-- QR Insights (real-time metrics)
CREATE TABLE IF NOT EXISTS app.qr_insights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    -- Time Period
    period_type VARCHAR(50) NOT NULL CHECK (period_type IN ('hour', 'day', 'week', 'month')),
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    
    -- Overall Metrics
    total_qr_codes INTEGER DEFAULT 0,
    active_qr_codes INTEGER DEFAULT 0,
    total_scans INTEGER DEFAULT 0,
    unique_visitors INTEGER DEFAULT 0,
    customers_acquired INTEGER DEFAULT 0,
    
    -- Performance
    avg_conversion_rate DECIMAL(5, 2),
    total_revenue DECIMAL(10, 2) DEFAULT 0,
    visit_rate DECIMAL(5, 2), -- scans to conversions
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, period_type, period_start)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_qr_codes_org ON app.qr_codes(organization_id);
CREATE INDEX IF NOT EXISTS idx_qr_codes_slug ON app.qr_codes(slug);
CREATE INDEX IF NOT EXISTS idx_qr_codes_status ON app.qr_codes(status);
CREATE INDEX IF NOT EXISTS idx_qr_codes_objective ON app.qr_codes(objective);
CREATE INDEX IF NOT EXISTS idx_qr_scans_qr_code ON app.qr_scans(qr_code_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_customer ON app.qr_scans(customer_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_created ON app.qr_scans(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qr_scans_session ON app.qr_scans(session_id);
CREATE INDEX IF NOT EXISTS idx_qr_analytics_qr_code ON app.qr_analytics(qr_code_id);
CREATE INDEX IF NOT EXISTS idx_qr_analytics_date ON app.qr_analytics(date DESC);
CREATE INDEX IF NOT EXISTS idx_qr_campaigns_org ON app.qr_campaigns(organization_id);
CREATE INDEX IF NOT EXISTS idx_qr_insights_org_period ON app.qr_insights(organization_id, period_start DESC);

-- Ensure generic update trigger helper exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE p.proname = 'update_membership_updated_at'
          AND n.nspname = 'public'
    ) THEN
        EXECUTE 'CREATE FUNCTION update_membership_updated_at() RETURNS TRIGGER AS $FUNC$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $FUNC$ LANGUAGE plpgsql';
    END IF;
END $$;

-- Update timestamps trigger
DROP TRIGGER IF EXISTS qr_codes_updated_at ON app.qr_codes;

CREATE TRIGGER qr_codes_updated_at
    BEFORE UPDATE ON app.qr_codes
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

DROP TRIGGER IF EXISTS qr_campaigns_updated_at ON app.qr_campaigns;

CREATE TRIGGER qr_campaigns_updated_at
    BEFORE UPDATE ON app.qr_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

-- Function to increment scan counters
CREATE OR REPLACE FUNCTION increment_qr_scan_count()
RETURNS TRIGGER AS $$
BEGIN
    -- Increment total scans
    UPDATE app.qr_codes 
    SET scan_count = scan_count + 1,
        updated_at = NOW()
    WHERE id = NEW.qr_code_id;
    
    -- Increment unique scans if this is first scan from this session
    IF NOT EXISTS (
        SELECT 1 FROM app.qr_scans 
        WHERE qr_code_id = NEW.qr_code_id 
        AND session_id = NEW.session_id 
        AND id != NEW.id
    ) THEN
        UPDATE app.qr_codes 
        SET unique_scan_count = unique_scan_count + 1
        WHERE id = NEW.qr_code_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS qr_scan_counter ON app.qr_scans;

CREATE TRIGGER qr_scan_counter
    AFTER INSERT ON app.qr_scans
    FOR EACH ROW
    EXECUTE FUNCTION increment_qr_scan_count();

-- Function to increment conversion counters
CREATE OR REPLACE FUNCTION increment_qr_conversion_count()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.converted = true AND (OLD.converted IS NULL OR OLD.converted = false) THEN
        UPDATE app.qr_codes 
        SET conversion_count = conversion_count + 1,
            updated_at = NOW()
        WHERE id = NEW.qr_code_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS qr_conversion_counter ON app.qr_scans;

CREATE TRIGGER qr_conversion_counter
    AFTER UPDATE ON app.qr_scans
    FOR EACH ROW
    EXECUTE FUNCTION increment_qr_conversion_count();

