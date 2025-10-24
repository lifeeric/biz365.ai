-- =====================================================
-- CAMPAIGN SYSTEM MIGRATION - PART 1: CORE TABLES
-- Instructions 1-16 Implementation
-- =====================================================

SET search_path TO app, public;

-- Enable UUID extension (with error handling)
DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
    RAISE NOTICE 'UUID extension enabled successfully';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'UUID extension requires superuser privileges. Using alternative UUID generation.';
    WHEN OTHERS THEN
        RAISE NOTICE 'UUID extension setup failed: %. Using alternative UUID generation.', SQLERRM;
END $$;

-- =====================================================
-- DROP EXISTING TABLES IF THEY EXIST (SAFE MIGRATION)
-- =====================================================

-- Drop tables in reverse dependency order (with error handling)
DO $$
BEGIN
    DROP TABLE IF EXISTS credit_purchases CASCADE;
    RAISE NOTICE 'Dropped credit_purchases table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop credit_purchases - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping credit_purchases: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS user_subscriptions CASCADE;
    RAISE NOTICE 'Dropped user_subscriptions table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop user_subscriptions - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping user_subscriptions: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS subscription_plans CASCADE;
    RAISE NOTICE 'Dropped subscription_plans table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop subscription_plans - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping subscription_plans: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS credit_system_config CASCADE;
    RAISE NOTICE 'Dropped credit_system_config table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop credit_system_config - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping credit_system_config: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS admin_campaign_management CASCADE;
    RAISE NOTICE 'Dropped admin_campaign_management table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop admin_campaign_management - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping admin_campaign_management: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS campaign_performance CASCADE;
    RAISE NOTICE 'Dropped campaign_performance table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop campaign_performance - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping campaign_performance: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS campaign_links CASCADE;
    RAISE NOTICE 'Dropped campaign_links table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop campaign_links - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping campaign_links: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS credit_transactions CASCADE;
    RAISE NOTICE 'Dropped credit_transactions table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop credit_transactions - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping credit_transactions: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS user_credits CASCADE;
    RAISE NOTICE 'Dropped user_credits table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop user_credits - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping user_credits: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS campaign_templates CASCADE;
    RAISE NOTICE 'Dropped campaign_templates table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop campaign_templates - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping campaign_templates: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS campaign_events CASCADE;
    RAISE NOTICE 'Dropped campaign_events table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop campaign_events - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping campaign_events: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS customer_segments CASCADE;
    RAISE NOTICE 'Dropped customer_segments table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop customer_segments - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping customer_segments: %', SQLERRM;
END $$;

DO $$
BEGIN
    DROP TABLE IF EXISTS campaigns CASCADE;
    RAISE NOTICE 'Dropped campaigns table';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop campaigns - insufficient privileges, will continue';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping campaigns: %', SQLERRM;
END $$;

-- =====================================================
-- 1. CAMPAIGNS TABLE (Core Campaign Data)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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
    
    -- Design & Content (Instructions 13-14)
    logo_url TEXT,
    logo_frame_type VARCHAR(10) CHECK (logo_frame_type IN ('square', 'circle')),
    banner_url TEXT,
    banner_position JSONB DEFAULT '{"x": 0, "y": 0, "scale": 1, "rotation": 0}',
    theme_color VARCHAR(7) DEFAULT '#3B82F6',
    text_color VARCHAR(7) DEFAULT '#FFFFFF',
    
    -- Publishing & Status (Instructions 15-16)
    status VARCHAR(20) NOT NULL CHECK (status IN ('draft', 'scheduled', 'live', 'completed', 'published')) DEFAULT 'draft',
    primary_channel VARCHAR(10) NOT NULL CHECK (primary_channel IN ('sms', 'email', 'whatsapp')) DEFAULT 'email',
    target_audience JSONB DEFAULT '{"type": "all", "segments": []}',
    campaign_link VARCHAR(255) UNIQUE,
    
    -- SMS Specific Content (Instruction 15)
    sms_message TEXT,
    sms_credits_used INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP WITH TIME ZONE
);

-- =====================================================
-- 2. CUSTOMER SEGMENTS TABLE (Segmentation Data)
-- =====================================================
CREATE TABLE IF NOT EXISTS customer_segments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    segment_id VARCHAR(50) NOT NULL,
    segment_name VARCHAR(100) NOT NULL,
    description TEXT,
    customer_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, segment_id)
);

-- =====================================================
-- 3. CAMPAIGN EVENTS TABLE (Festival & Custom Events)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    event_name VARCHAR(255) NOT NULL,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('festival', 'custom', 'weekly')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_by UUID, -- Admin user ID
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 4. CAMPAIGN TEMPLATES TABLE (Event Templates)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    template_type VARCHAR(20) NOT NULL CHECK (template_type IN ('no_discount', 'free_item', 'discount_price', 'discount_percentage')),
    template_name VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_url TEXT,
    sms_content TEXT,
    email_content JSONB,
    whatsapp_content JSONB,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 5. USER CREDITS TABLE (Credit Management)
-- =====================================================
CREATE TABLE IF NOT EXISTS user_credits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    organization_id UUID, -- Made optional - users can have credits without organization
    sms_credits INTEGER DEFAULT 100,
    email_credits INTEGER DEFAULT 100,
    whatsapp_credits INTEGER DEFAULT 100,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id) -- Each user can have only one credit record
);

-- =====================================================
-- 6. CREDIT TRANSACTIONS TABLE (Transaction History)
-- =====================================================
CREATE TABLE IF NOT EXISTS credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    campaign_id UUID,
    transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('deduction', 'refund', 'bonus', 'initial')),
    channel VARCHAR(10) NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp')),
    credits_amount INTEGER NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 7. CAMPAIGN LINKS TABLE (Link Management)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL,
    link_code VARCHAR(10) UNIQUE NOT NULL,
    full_url TEXT NOT NULL,
    qr_code_url TEXT,
    click_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 8. CAMPAIGN PERFORMANCE TABLE (Analytics)
-- =====================================================
CREATE TABLE IF NOT EXISTS campaign_performance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL,
    performance_date DATE NOT NULL,
    channel VARCHAR(10) NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp')),
    sent_count INTEGER DEFAULT 0,
    delivered_count INTEGER DEFAULT 0,
    opened_count INTEGER DEFAULT 0,
    clicked_count INTEGER DEFAULT 0,
    converted_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, performance_date)
);

-- =====================================================
-- 9. ADMIN CAMPAIGN MANAGEMENT TABLE (Admin Actions)
-- =====================================================
CREATE TABLE IF NOT EXISTS admin_campaign_management (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_user_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    target_id UUID,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 10. CREDIT SYSTEM CONFIGURATION TABLE (Admin Settings)
-- =====================================================
CREATE TABLE IF NOT EXISTS credit_system_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value JSONB NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by UUID, -- Admin user who created this config
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 11. SUBSCRIPTION PLANS TABLE (Admin-Configurable Plans)
-- =====================================================
CREATE TABLE IF NOT EXISTS subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_name VARCHAR(100) NOT NULL,
    plan_type VARCHAR(50) NOT NULL, -- 'free', 'paid', 'premium', etc.
    monthly_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(3) DEFAULT 'USD',
    features JSONB, -- Plan features and limits
    is_active BOOLEAN DEFAULT true,
    created_by UUID, -- Admin user who created this plan
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 12. USER SUBSCRIPTIONS TABLE (User Plan Assignments)
-- =====================================================
CREATE TABLE IF NOT EXISTS user_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    plan_id UUID NOT NULL,
    subscription_status VARCHAR(50) DEFAULT 'active', -- 'active', 'inactive', 'cancelled', 'expired'
    start_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    end_date TIMESTAMP WITH TIME ZONE,
    auto_renew BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 13. CREDIT PURCHASE TRANSACTIONS TABLE (Payment Integration)
-- =====================================================
CREATE TABLE IF NOT EXISTS credit_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    organization_id UUID,
    channel VARCHAR(50) NOT NULL, -- 'sms', 'email', 'whatsapp'
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(10,4) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    payment_method VARCHAR(50), -- 'stripe', 'paypal', etc.
    payment_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'completed', 'failed', 'refunded'
    stripe_payment_intent_id VARCHAR(255),
    transaction_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- =====================================================
-- PART 1 COMPLETE
-- Next: Run 016b_campaign_system_part2_functions.sql
-- =====================================================
