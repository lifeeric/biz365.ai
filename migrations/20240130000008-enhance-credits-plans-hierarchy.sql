-- Migration: Enhanced Credits & Plans Hierarchy (Instruction 31)
-- Description: Creates comprehensive credit tracking system with audit trail

SET search_path TO app, public;

-- Create users table with globally unique email
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan VARCHAR(20) NOT NULL DEFAULT 'Free' CHECK (plan IN ('Free', 'Pro')),
    plan_start_date TIMESTAMP WITH TIME ZONE,
    plan_end_date TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_verified_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'users') THEN
        ALTER TABLE users
            ADD COLUMN IF NOT EXISTS plan VARCHAR(20) NOT NULL DEFAULT 'Free' CHECK (plan IN ('Free', 'Pro')),
            ADD COLUMN IF NOT EXISTS plan_start_date TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS plan_end_date TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS metadata JSONB;
    END IF;
END $$;

-- Create enhanced user_credits table
CREATE TABLE IF NOT EXISTS user_credits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Live balances by channel
    sms_balance INTEGER NOT NULL DEFAULT 0,
    email_balance INTEGER NOT NULL DEFAULT 0,
    whatsapp_balance INTEGER NOT NULL DEFAULT 0,
    
    -- Total credits used (for analytics)
    total_sms_used INTEGER NOT NULL DEFAULT 0,
    total_email_used INTEGER NOT NULL DEFAULT 0,
    total_whatsapp_used INTEGER NOT NULL DEFAULT 0,
    
    -- Last usage timestamps
    last_sms_usage TIMESTAMP WITH TIME ZONE,
    last_email_usage TIMESTAMP WITH TIME ZONE,
    last_whatsapp_usage TIMESTAMP WITH TIME ZONE,
    
    -- Credit limits (plan-based)
    sms_limit INTEGER,
    email_limit INTEGER,
    whatsapp_limit INTEGER,
    
    -- Metadata
    metadata JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT unique_user_credits UNIQUE (user_id)
);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'user_credits') THEN
        ALTER TABLE user_credits
            ADD COLUMN IF NOT EXISTS sms_balance INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS email_balance INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS whatsapp_balance INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS total_sms_used INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS total_email_used INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS total_whatsapp_used INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS last_sms_usage TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS last_email_usage TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS last_whatsapp_usage TIMESTAMP WITH TIME ZONE,
            ADD COLUMN IF NOT EXISTS sms_limit INTEGER,
            ADD COLUMN IF NOT EXISTS email_limit INTEGER,
            ADD COLUMN IF NOT EXISTS whatsapp_limit INTEGER,
            ADD COLUMN IF NOT EXISTS metadata JSONB;
    END IF;
END $$;

-- Create credit_ledger table for audit trail
CREATE TABLE IF NOT EXISTS credit_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
    
    -- Transaction details
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('SMS', 'Email', 'WhatsApp')),
    action VARCHAR(20) NOT NULL CHECK (action IN ('send', 'schedule', 'refund', 'topup', 'deduction')),
    units INTEGER NOT NULL,
    
    -- Credit calculation
    credits_debited INTEGER NOT NULL,
    credits_refunded INTEGER,
    
    -- Rule snapshot (for audit consistency)
    rule_snapshot JSONB NOT NULL,
    
    -- Transaction metadata
    batch_size INTEGER,
    audience_size INTEGER,
    campaign_name VARCHAR(255),
    
    -- Status and tracking
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('success', 'failed', 'partial', 'pending', 'refunded')),
    idempotency_key VARCHAR(255),
    
    -- Error handling
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    
    -- Audit fields
    processed_at TIMESTAMP WITH TIME ZONE,
    refunded_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create credit_rules table for rule management
CREATE TABLE IF NOT EXISTS credit_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Rule versioning
    version VARCHAR(50) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    active_from TIMESTAMP WITH TIME ZONE NOT NULL,
    active_until TIMESTAMP WITH TIME ZONE,
    
    -- SMS rules
    sms_chars_per_credit INTEGER NOT NULL DEFAULT 50,
    sms_max_length INTEGER NOT NULL DEFAULT 160,
    sms_long_message_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.0,
    
    -- WhatsApp rules
    whatsapp_credits_per_msg INTEGER NOT NULL DEFAULT 1,
    whatsapp_media_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.0,
    
    -- Email rules
    email_credits_per_msg INTEGER NOT NULL DEFAULT 1,
    email_attachment_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.0,
    
    -- Plan-based limits
    free_plan_limits JSONB NOT NULL,
    pro_plan_limits JSONB NOT NULL,
    
    -- Metadata
    description TEXT,
    created_by UUID NOT NULL,
    metadata JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for users table
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_organization_id ON users(organization_id);
CREATE INDEX IF NOT EXISTS idx_users_plan ON users(plan);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_email_verified ON users(email_verified);
CREATE INDEX IF NOT EXISTS idx_users_last_login_at ON users(last_login_at);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

-- Create indexes for user_credits table
CREATE INDEX IF NOT EXISTS idx_user_credits_user_id ON user_credits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credits_organization_id ON user_credits(organization_id);
CREATE INDEX IF NOT EXISTS idx_user_credits_sms_balance ON user_credits(sms_balance);
CREATE INDEX IF NOT EXISTS idx_user_credits_email_balance ON user_credits(email_balance);
CREATE INDEX IF NOT EXISTS idx_user_credits_whatsapp_balance ON user_credits(whatsapp_balance);
CREATE INDEX IF NOT EXISTS idx_user_credits_last_sms_usage ON user_credits(last_sms_usage);
CREATE INDEX IF NOT EXISTS idx_user_credits_last_email_usage ON user_credits(last_email_usage);
CREATE INDEX IF NOT EXISTS idx_user_credits_last_whatsapp_usage ON user_credits(last_whatsapp_usage);

-- Create indexes for credit_ledger table
CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_id ON credit_ledger(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_organization_id ON credit_ledger(organization_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_campaign_id ON credit_ledger(campaign_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_channel ON credit_ledger(channel);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_action ON credit_ledger(action);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_status ON credit_ledger(status);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_created_at ON credit_ledger(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_idempotency_key_unique 
    ON credit_ledger(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_created_at ON credit_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_org_created_at ON credit_ledger(organization_id, created_at);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_campaign_created_at ON credit_ledger(campaign_id, created_at);

-- Create indexes for credit_rules table
CREATE INDEX IF NOT EXISTS idx_credit_rules_organization_id ON credit_rules(organization_id);
CREATE INDEX IF NOT EXISTS idx_credit_rules_version ON credit_rules(version);
CREATE INDEX IF NOT EXISTS idx_credit_rules_is_active ON credit_rules(is_active);
CREATE INDEX IF NOT EXISTS idx_credit_rules_active_from ON credit_rules(active_from);
CREATE INDEX IF NOT EXISTS idx_credit_rules_active_until ON credit_rules(active_until);
CREATE INDEX IF NOT EXISTS idx_credit_rules_org_active ON credit_rules(organization_id, is_active);
CREATE INDEX IF NOT EXISTS idx_credit_rules_org_active_from ON credit_rules(organization_id, active_from);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_users_updated_at') THEN
        CREATE TRIGGER update_users_updated_at 
            BEFORE UPDATE ON users 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_user_credits_updated_at') THEN
        CREATE TRIGGER update_user_credits_updated_at 
            BEFORE UPDATE ON user_credits 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_credit_ledger_updated_at') THEN
        CREATE TRIGGER update_credit_ledger_updated_at 
            BEFORE UPDATE ON credit_ledger 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_credit_rules_updated_at') THEN
        CREATE TRIGGER update_credit_rules_updated_at 
            BEFORE UPDATE ON credit_rules 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Insert default credit rules for organizations
INSERT INTO credit_rules (
    organization_id,
    version,
    is_active,
    active_from,
    sms_chars_per_credit,
    sms_max_length,
    sms_long_message_multiplier,
    whatsapp_credits_per_msg,
    whatsapp_media_multiplier,
    email_credits_per_msg,
    email_attachment_multiplier,
    free_plan_limits,
    pro_plan_limits,
    description,
    created_by
)
SELECT 
    o.id as organization_id,
    '1.0.0' as version,
    TRUE as is_active,
    NOW() as active_from,
    50 as sms_chars_per_credit,
    160 as sms_max_length,
    1.0 as sms_long_message_multiplier,
    1 as whatsapp_credits_per_msg,
    1.0 as whatsapp_media_multiplier,
    1 as email_credits_per_msg,
    1.0 as email_attachment_multiplier,
    '{"smsMonthlyLimit": 100, "emailMonthlyLimit": 100, "whatsappMonthlyLimit": 100}'::jsonb as free_plan_limits,
    '{"smsMonthlyLimit": 1000, "emailMonthlyLimit": 1000, "whatsappMonthlyLimit": 1000}'::jsonb as pro_plan_limits,
    'Default credit rules' as description,
    o.id as created_by
FROM organizations o
WHERE NOT EXISTS (
    SELECT 1 FROM credit_rules cr 
    WHERE cr.organization_id = o.id AND cr.is_active = TRUE
);

-- Add comments
COMMENT ON TABLE users IS 'Users with globally unique email addresses';
COMMENT ON TABLE user_credits IS 'Real-time credit balances and usage tracking';
COMMENT ON TABLE credit_ledger IS 'Comprehensive audit trail for all credit transactions';
COMMENT ON TABLE credit_rules IS 'Credit calculation rules with versioning and snapshots';

DO $$
DECLARE
    item RECORD;
BEGIN
    FOR item IN SELECT * FROM (VALUES
        ('users', 'email', 'Globally unique email address'),
        ('users', 'plan', 'User plan (synced from Plan Master)'),
        ('users', 'email_verified', 'Whether email is verified'),
        ('user_credits', 'sms_balance', 'Current SMS credit balance'),
        ('user_credits', 'email_balance', 'Current Email credit balance'),
        ('user_credits', 'whatsapp_balance', 'Current WhatsApp credit balance'),
        ('user_credits', 'total_sms_used', 'Total SMS credits used'),
        ('user_credits', 'total_email_used', 'Total Email credits used'),
        ('user_credits', 'total_whatsapp_used', 'Total WhatsApp credits used'),
        ('credit_ledger', 'channel', 'Communication channel: SMS, Email, WhatsApp'),
        ('credit_ledger', 'action', 'Type of credit action: send, schedule, refund, topup, deduction'),
        ('credit_ledger', 'units', 'Number of messages/emails sent'),
        ('credit_ledger', 'credits_debited', 'Credits deducted from balance'),
        ('credit_ledger', 'credits_refunded', 'Credits refunded (if applicable)'),
        ('credit_ledger', 'rule_snapshot', 'Snapshot of credit rules used for audit consistency'),
        ('credit_ledger', 'status', 'Transaction status: success, failed, partial, pending, refunded'),
        ('credit_ledger', 'idempotency_key', 'Idempotency key to prevent double-charging'),
        ('credit_rules', 'version', 'Rule version identifier'),
        ('credit_rules', 'is_active', 'Whether this rule set is currently active'),
        ('credit_rules', 'active_from', 'When this rule set becomes active'),
        ('credit_rules', 'active_until', 'When this rule set expires'),
        ('credit_rules', 'sms_chars_per_credit', 'Characters per SMS credit'),
        ('credit_rules', 'whatsapp_credits_per_msg', 'Credits per WhatsApp message'),
        ('credit_rules', 'email_credits_per_msg', 'Credits per email'),
        ('credit_rules', 'free_plan_limits', 'Monthly limits for free plan'),
        ('credit_rules', 'pro_plan_limits', 'Monthly limits for pro plan')
    ) AS t(table_name, column_name, comment_text)
    LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = current_schema()
              AND table_name = item.table_name
              AND column_name = item.column_name
        ) THEN
            EXECUTE format('COMMENT ON COLUMN %I.%I IS %L', item.table_name, item.column_name, item.comment_text);
        END IF;
    END LOOP;
END $$;
