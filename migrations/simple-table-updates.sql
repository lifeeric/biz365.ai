-- Simple table updates to add missing columns
-- This script safely adds missing columns to existing tables

-- Add slug column to qr_codes table
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS slug VARCHAR(255);

-- Add objective column to qr_codes table
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS objective VARCHAR(100);

-- Add target_type column to qr_codes table  
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS target_type VARCHAR(50);

-- Add status column to qr_codes table (different from is_active)
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active';

-- Add missing columns to qr_codes for Magic QR functionality
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS collection_method VARCHAR(50);
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS form_fields JSONB;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS reward_enabled BOOLEAN DEFAULT false;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS reward_type VARCHAR(50);
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS reward_value JSONB;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS reward_expiry_days INTEGER;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS communication_channels TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[];
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS auto_message_enabled BOOLEAN DEFAULT false;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS auto_message_template_id UUID;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS theme_color VARCHAR(7) DEFAULT '#000000';
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS custom_message TEXT;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS qr_format VARCHAR(10) DEFAULT 'png';
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS qr_size INTEGER DEFAULT 512;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS unique_scan_count INTEGER DEFAULT 0;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS conversion_count INTEGER DEFAULT 0;
ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS created_by UUID;

-- Add missing columns to chat_threads for WhatsApp functionality
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS priority VARCHAR(50) DEFAULT 'normal';
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS session_expires_at TIMESTAMPTZ;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS session_active BOOLEAN DEFAULT true;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS consent_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS consent_source VARCHAR(100);
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS message_count INTEGER DEFAULT 0;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS unread_count INTEGER DEFAULT 0;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS first_message_at TIMESTAMPTZ;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE app.chat_threads ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Add missing columns to chat_messages for WhatsApp functionality
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(50) DEFAULT 'text';
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS media_url TEXT;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS media_type VARCHAR(50);
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS media_size INTEGER;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS template_id UUID;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS template_name VARCHAR(255);
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS template_variables JSONB;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'sent';
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS failed_reason TEXT;
ALTER TABLE app.chat_messages ADD COLUMN IF NOT EXISTS whatsapp_message_id VARCHAR(255);

-- Add missing columns to whatsapp_config
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS provider VARCHAR(50);
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS api_key TEXT;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS api_secret TEXT;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS phone_number VARCHAR(20);
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS sender_id VARCHAR(50);
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS webhook_url TEXT;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS business_profile JSONB;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS auto_reply_enabled BOOLEAN DEFAULT false;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS auto_reply_message TEXT;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS business_hours JSONB;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT false;
ALTER TABLE app.whatsapp_config ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

-- Add missing columns to membership_plans
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS type VARCHAR(50);
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'INR';
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS duration_days INTEGER;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS benefits JSONB DEFAULT '[]'::jsonb;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS terms TEXT;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS can_club_with_loyalty BOOLEAN DEFAULT false;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS activation_delay_hours INTEGER DEFAULT 0;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS redeemable_locations VARCHAR(255) DEFAULT 'in_store';
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS theme_color VARCHAR(7);
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE app.membership_plans ADD COLUMN IF NOT EXISTS created_by UUID;

-- Add missing columns to memberships
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN DEFAULT false;
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'INR';
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50);
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'completed';
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS transaction_id VARCHAR(255);
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS benefits_used JSONB DEFAULT '{}'::jsonb;
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS total_savings DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS renewal_reminder_sent BOOLEAN DEFAULT false;
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS renewal_reminder_sent_at TIMESTAMPTZ;
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE app.memberships ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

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
    type VARCHAR(50) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    payment_method VARCHAR(50),
    payment_status VARCHAR(50) DEFAULT 'pending',
    payment_gateway VARCHAR(50),
    transaction_id VARCHAR(255),
    gateway_response JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
