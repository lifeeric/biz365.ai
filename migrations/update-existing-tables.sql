-- Update existing tables to match new schema
-- This script safely modifies existing tables without dropping data

-- ==============================================
-- QR CODES TABLE UPDATES
-- ==============================================

-- Add missing columns to existing qr_codes table
ALTER TABLE app.qr_codes 
ADD COLUMN IF NOT EXISTS slug VARCHAR(255),
ADD COLUMN IF NOT EXISTS objective VARCHAR(100) CHECK (objective IN ('acquire', 'business_card', 'event', 'social', 'loyalty', 'feedback', 'menu', 'wifi')),
ADD COLUMN IF NOT EXISTS target_type VARCHAR(50) CHECK (target_type IN ('url', 'landing_page', 'whatsapp', 'form', 'text', 'vcard')),
ADD COLUMN IF NOT EXISTS collection_method VARCHAR(50) CHECK (collection_method IN ('whatsapp', 'landing_page', 'form')),
ADD COLUMN IF NOT EXISTS form_fields JSONB,
ADD COLUMN IF NOT EXISTS reward_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reward_type VARCHAR(50) CHECK (reward_type IN ('discount', 'points', 'freebie', 'coupon')),
ADD COLUMN IF NOT EXISTS reward_value JSONB,
ADD COLUMN IF NOT EXISTS reward_expiry_days INTEGER,
ADD COLUMN IF NOT EXISTS communication_channels TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[],
ADD COLUMN IF NOT EXISTS auto_message_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS auto_message_template_id UUID,
ADD COLUMN IF NOT EXISTS theme_color VARCHAR(7) DEFAULT '#000000',
ADD COLUMN IF NOT EXISTS custom_message TEXT,
ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'inactive', 'expired')),
ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS qr_format VARCHAR(10) DEFAULT 'png' CHECK (qr_format IN ('png', 'svg', 'pdf')),
ADD COLUMN IF NOT EXISTS qr_size INTEGER DEFAULT 512,
ADD COLUMN IF NOT EXISTS unique_scan_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS conversion_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS created_by UUID;

-- Update existing data to set default values
DO $$
DECLARE
    has_is_active BOOLEAN;
    has_target_url BOOLEAN;
    has_data BOOLEAN;
    update_sql TEXT;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'app'
          AND table_name = 'qr_codes'
          AND column_name = 'is_active'
    ) INTO has_is_active;

    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'app'
          AND table_name = 'qr_codes'
          AND column_name = 'target_url'
    ) INTO has_target_url;

    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'app'
          AND table_name = 'qr_codes'
          AND column_name = 'data'
    ) INTO has_data;

    update_sql := '
        UPDATE app.qr_codes
        SET
            objective = COALESCE(objective, ''acquire''),
            target_type = COALESCE(target_type, ''url'')';

    IF has_is_active THEN
        update_sql := update_sql || ',
            status = COALESCE(status, CASE WHEN is_active = true THEN ''active'' ELSE ''inactive'' END),
            activated_at = CASE
                WHEN activated_at IS NULL AND is_active = true THEN created_at
                ELSE activated_at
            END';
    ELSE
        update_sql := update_sql || ',
            status = COALESCE(status, ''inactive''),
            activated_at = COALESCE(activated_at, created_at)';
    END IF;

    IF has_target_url OR has_data THEN
        update_sql := update_sql || ',
            target_value = COALESCE(target_value';
        IF has_target_url THEN
            update_sql := update_sql || ', target_url';
        END IF;
        IF has_data THEN
            update_sql := update_sql || ', data';
        END IF;
        update_sql := update_sql || ', '''')';
    ELSE
        update_sql := update_sql || ',
            target_value = COALESCE(target_value, '''')';
    END IF;

    update_sql := update_sql || '
        WHERE objective IS NULL
           OR target_type IS NULL
           OR status IS NULL
           OR target_value IS NULL
           OR activated_at IS NULL;';

    EXECUTE update_sql;
END $$;

-- Add unique constraint on slug if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'qr_codes_organization_slug_unique'
    ) THEN
        ALTER TABLE app.qr_codes ADD CONSTRAINT qr_codes_organization_slug_unique UNIQUE (organization_id, slug);
    END IF;
END $$;

-- ==============================================
-- CHAT TABLES UPDATES
-- ==============================================

-- Add missing columns to existing chat_threads table
ALTER TABLE app.chat_threads 
ADD COLUMN IF NOT EXISTS priority VARCHAR(50) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
ADD COLUMN IF NOT EXISTS session_expires_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS session_active BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS consent_status VARCHAR(50) DEFAULT 'pending' CHECK (consent_status IN ('opted_in', 'opted_out', 'pending')),
ADD COLUMN IF NOT EXISTS consent_source VARCHAR(100),
ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS message_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS unread_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN IF NOT EXISTS first_message_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Add missing columns to existing chat_messages table
ALTER TABLE app.chat_messages 
ADD COLUMN IF NOT EXISTS message_type VARCHAR(50) DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'document', 'audio', 'video', 'template', 'location')),
ADD COLUMN IF NOT EXISTS media_url TEXT,
ADD COLUMN IF NOT EXISTS media_type VARCHAR(50),
ADD COLUMN IF NOT EXISTS media_size INTEGER,
ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
ADD COLUMN IF NOT EXISTS template_id UUID,
ADD COLUMN IF NOT EXISTS template_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS template_variables JSONB,
ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'sent' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS failed_reason TEXT,
ADD COLUMN IF NOT EXISTS whatsapp_message_id VARCHAR(255);

-- ==============================================
-- WHATSAPP CONFIG TABLE UPDATES
-- ==============================================

-- Add missing columns to existing whatsapp_config table
ALTER TABLE app.whatsapp_config 
ADD COLUMN IF NOT EXISTS provider VARCHAR(50) CHECK (provider IN ('twilio', 'waba', 'bsp')),
ADD COLUMN IF NOT EXISTS api_key TEXT,
ADD COLUMN IF NOT EXISTS api_secret TEXT,
ADD COLUMN IF NOT EXISTS phone_number VARCHAR(20),
ADD COLUMN IF NOT EXISTS sender_id VARCHAR(50),
ADD COLUMN IF NOT EXISTS webhook_url TEXT,
ADD COLUMN IF NOT EXISTS business_profile JSONB,
ADD COLUMN IF NOT EXISTS auto_reply_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS auto_reply_message TEXT,
ADD COLUMN IF NOT EXISTS business_hours JSONB,
ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

-- ==============================================
-- MEMBERSHIP TABLES UPDATES
-- ==============================================

-- Add missing columns to existing membership_plans table
ALTER TABLE app.membership_plans 
ADD COLUMN IF NOT EXISTS type VARCHAR(50) CHECK (type IN ('bundle', 'wallet')),
ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'INR',
ADD COLUMN IF NOT EXISTS duration_days INTEGER,
ADD COLUMN IF NOT EXISTS benefits JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS terms TEXT,
ADD COLUMN IF NOT EXISTS can_club_with_loyalty BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS activation_delay_hours INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS redeemable_locations VARCHAR(255) DEFAULT 'in_store',
ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS theme_color VARCHAR(7),
ADD COLUMN IF NOT EXISTS logo_url TEXT,
ADD COLUMN IF NOT EXISTS created_by UUID;

-- Add missing columns to existing memberships table
ALTER TABLE app.memberships 
ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'INR',
ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50),
ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
ADD COLUMN IF NOT EXISTS transaction_id VARCHAR(255),
ADD COLUMN IF NOT EXISTS benefits_used JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS total_savings DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS renewal_reminder_sent BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS renewal_reminder_sent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- ==============================================
-- CREATE MISSING TABLES
-- ==============================================

-- Create quick_replies table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.quick_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    shortcut VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(100),
    usage_count INTEGER DEFAULT 0,
    created_by UUID REFERENCES app.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, shortcut)
);

-- Create membership_transactions table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.membership_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL REFERENCES app.memberships(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('purchase', 'renewal', 'refund')),
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    payment_method VARCHAR(50),
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed')),
    payment_gateway VARCHAR(50),
    transaction_id VARCHAR(255),
    gateway_response JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_amount CHECK (amount >= 0)
);

-- ==============================================
-- CREATE INDEXES
-- ==============================================

-- QR Codes indexes
CREATE INDEX IF NOT EXISTS idx_qr_codes_slug ON app.qr_codes(slug);
CREATE INDEX IF NOT EXISTS idx_qr_codes_objective ON app.qr_codes(objective);
CREATE INDEX IF NOT EXISTS idx_qr_codes_status ON app.qr_codes(status);

-- Chat indexes
CREATE INDEX IF NOT EXISTS idx_chat_threads_session ON app.chat_threads(session_active, session_expires_at);
CREATE INDEX IF NOT EXISTS idx_chat_threads_consent ON app.chat_threads(consent_status);
CREATE INDEX IF NOT EXISTS idx_chat_messages_status ON app.chat_messages(status);
CREATE INDEX IF NOT EXISTS idx_chat_messages_template ON app.chat_messages(template_id);

-- Membership indexes
CREATE INDEX IF NOT EXISTS idx_membership_plans_type ON app.membership_plans(type);
CREATE INDEX IF NOT EXISTS idx_membership_plans_status ON app.membership_plans(status);
CREATE INDEX IF NOT EXISTS idx_memberships_payment_status ON app.memberships(payment_status);
CREATE INDEX IF NOT EXISTS idx_membership_transactions_type ON app.membership_transactions(type);

-- Quick replies index
CREATE INDEX IF NOT EXISTS idx_quick_replies_org ON app.quick_replies(organization_id);

-- ==============================================
-- CREATE TRIGGERS (if they don't exist)
-- ==============================================

-- Update timestamps trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- QR scan counter trigger
CREATE OR REPLACE FUNCTION increment_qr_scan_count()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE app.qr_codes 
    SET scan_count = scan_count + 1,
        updated_at = NOW()
    WHERE id = NEW.qr_code_id;
    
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

-- QR conversion counter trigger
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

-- Create triggers if they don't exist
DO $$
BEGIN
    -- QR scan counter trigger
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'qr_scan_counter'
    ) THEN
        CREATE TRIGGER qr_scan_counter
            AFTER INSERT ON app.qr_scans
            FOR EACH ROW
            EXECUTE FUNCTION increment_qr_scan_count();
    END IF;
    
    -- QR conversion counter trigger
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'qr_conversion_counter'
    ) THEN
        CREATE TRIGGER qr_conversion_counter
            AFTER UPDATE ON app.qr_scans
            FOR EACH ROW
            EXECUTE FUNCTION increment_qr_conversion_count();
    END IF;
END $$;

-- Apply update triggers to all tables
DROP TRIGGER IF EXISTS qr_codes_updated_at ON app.qr_codes;
CREATE TRIGGER qr_codes_updated_at
    BEFORE UPDATE ON app.qr_codes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS chat_threads_updated_at ON app.chat_threads;
CREATE TRIGGER chat_threads_updated_at
    BEFORE UPDATE ON app.chat_threads
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS chat_messages_updated_at ON app.chat_messages;
CREATE TRIGGER chat_messages_updated_at
    BEFORE UPDATE ON app.chat_messages
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS whatsapp_config_updated_at ON app.whatsapp_config;
CREATE TRIGGER whatsapp_config_updated_at
    BEFORE UPDATE ON app.whatsapp_config
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS membership_plans_updated_at ON app.membership_plans;
CREATE TRIGGER membership_plans_updated_at
    BEFORE UPDATE ON app.membership_plans
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS memberships_updated_at ON app.memberships;
CREATE TRIGGER memberships_updated_at
    BEFORE UPDATE ON app.memberships
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS quick_replies_updated_at ON app.quick_replies;
CREATE TRIGGER quick_replies_updated_at
    BEFORE UPDATE ON app.quick_replies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

COMMENT ON TABLE app.qr_codes IS 'Updated QR codes table with new Magic QR features';
COMMENT ON TABLE app.chat_threads IS 'Updated chat threads with WhatsApp session management';
COMMENT ON TABLE app.chat_messages IS 'Updated chat messages with template and media support';
COMMENT ON TABLE app.whatsapp_config IS 'Updated WhatsApp configuration with provider settings';
COMMENT ON TABLE app.membership_plans IS 'Updated membership plans with bundle/wallet types';
COMMENT ON TABLE app.memberships IS 'Updated memberships with payment and renewal tracking';
