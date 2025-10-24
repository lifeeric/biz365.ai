-- =====================================================
-- CAMPAIGN SYSTEM MIGRATION - PART 2: FUNCTIONS, TRIGGERS & INDEXES
-- Instructions 1-16 Implementation
-- =====================================================

SET search_path TO app, public;

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function to generate unique campaign IDs (Instruction 7)
CREATE OR REPLACE FUNCTION generate_campaign_id()
RETURNS TRIGGER AS $$
DECLARE
    user_initials VARCHAR(10);
    campaign_date VARCHAR(10);
    sequence_num INTEGER;
    new_campaign_id VARCHAR(50);
BEGIN
    -- Get user initials from email or name
    SELECT COALESCE(
        UPPER(LEFT(SPLIT_PART(email, '@', 1), 3)),
        UPPER(LEFT(COALESCE(first_name, 'BIZ'), 3))
    ) INTO user_initials
    FROM users 
    WHERE id = NEW.user_id;
    
    -- Format: BIZ-YYYY-MM-DD-XXX
    campaign_date := TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD');
    
    -- Get next sequence number for today
    SELECT COALESCE(MAX(CAST(SPLIT_PART(campaign_id, '-', 5) AS INTEGER)), 0) + 1
    INTO sequence_num
    FROM campaigns 
    WHERE campaign_id LIKE user_initials || '-' || campaign_date || '-%';
    
    -- Generate new campaign ID
    new_campaign_id := user_initials || '-' || campaign_date || '-' || LPAD(sequence_num::TEXT, 3, '0');
    
    -- Set the campaign_id
    NEW.campaign_id := new_campaign_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to generate unique link codes (Instruction 15)
CREATE OR REPLACE FUNCTION generate_link_code()
RETURNS TRIGGER AS $$
DECLARE
    new_link_code VARCHAR(10);
    code_exists BOOLEAN;
BEGIN
    LOOP
        -- Generate random 5-character code
        new_link_code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 5));
        
        -- Check if code already exists
        SELECT EXISTS(SELECT 1 FROM campaign_links WHERE link_code = new_link_code) INTO code_exists;
        
        -- If code is unique, break the loop
        IF NOT code_exists THEN
            EXIT;
        END IF;
    END LOOP;
    
    -- Set the link code and generate full URL
    NEW.link_code := new_link_code;
    NEW.full_url := 'https://l.reelo.io/' || new_link_code;
    NEW.qr_code_url := 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' || NEW.full_url;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate SMS credits (Dynamic based on admin config)
CREATE OR REPLACE FUNCTION calculate_sms_credits(message_text TEXT)
RETURNS INTEGER AS $$
DECLARE
    chars_per_credit INTEGER := 50; -- Default value
BEGIN
    -- Get admin-configured characters per credit
    SELECT (config_value->>'chars_per_credit')::INTEGER INTO chars_per_credit
    FROM credit_system_config 
    WHERE config_key = 'sms_credit_settings' 
    AND is_active = true
    LIMIT 1;
    
    -- Use default if no config found
    IF chars_per_credit IS NULL THEN
        chars_per_credit := 50;
    END IF;
    
    -- Calculate credits needed (rounded up)
    RETURN CEIL(LENGTH(message_text)::FLOAT / chars_per_credit::FLOAT);
END;
$$ LANGUAGE plpgsql;

-- Function to get credit usage per channel (Dynamic based on admin config)
CREATE OR REPLACE FUNCTION get_credit_usage_per_channel(channel_name TEXT)
RETURNS INTEGER AS $$
DECLARE
    credits_per_use INTEGER := 1; -- Default value
BEGIN
    -- Get admin-configured credits per use for the channel
    SELECT (config_value->>'credits_per_use')::INTEGER INTO credits_per_use
    FROM credit_system_config 
    WHERE config_key = channel_name || '_credit_settings' 
    AND is_active = true
    LIMIT 1;
    
    -- Use default if no config found
    IF credits_per_use IS NULL THEN
        credits_per_use := 1;
    END IF;
    
    RETURN credits_per_use;
END;
$$ LANGUAGE plpgsql;

-- Function to deduct credits from user balance
CREATE OR REPLACE FUNCTION deduct_user_credits(
    p_user_id UUID,
    p_channel TEXT,
    p_message_text TEXT DEFAULT NULL,
    p_campaign_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    credits_needed INTEGER := 1;
    current_credits INTEGER := 0;
    credits_per_use INTEGER := 1;
    chars_per_credit INTEGER := 50;
BEGIN
    -- Get admin configuration for the channel
    SELECT 
        COALESCE((config_value->>'credits_per_use')::INTEGER, 1),
        COALESCE((config_value->>'chars_per_credit')::INTEGER, 50)
    INTO credits_per_use, chars_per_credit
    FROM credit_system_config 
    WHERE config_key = p_channel || '_credit_settings' 
    AND is_active = true
    LIMIT 1;
    
    -- Calculate credits needed based on channel
    IF p_channel = 'sms' AND p_message_text IS NOT NULL THEN
        credits_needed := CEIL(LENGTH(p_message_text)::FLOAT / chars_per_credit::FLOAT);
    ELSE
        credits_needed := credits_per_use;
    END IF;
    
    -- Get current credits for the channel
    CASE p_channel
        WHEN 'sms' THEN
            SELECT sms_credits INTO current_credits FROM user_credits WHERE user_id = p_user_id;
        WHEN 'email' THEN
            SELECT email_credits INTO current_credits FROM user_credits WHERE user_id = p_user_id;
        WHEN 'whatsapp' THEN
            SELECT whatsapp_credits INTO current_credits FROM user_credits WHERE user_id = p_user_id;
        ELSE
            RETURN FALSE;
    END CASE;
    
    -- Check if user has enough credits
    IF current_credits < credits_needed THEN
        RETURN FALSE; -- Insufficient credits
    END IF;
    
    -- Deduct credits
    CASE p_channel
        WHEN 'sms' THEN
            UPDATE user_credits SET sms_credits = sms_credits - credits_needed WHERE user_id = p_user_id;
        WHEN 'email' THEN
            UPDATE user_credits SET email_credits = email_credits - credits_needed WHERE user_id = p_user_id;
        WHEN 'whatsapp' THEN
            UPDATE user_credits SET whatsapp_credits = whatsapp_credits - credits_needed WHERE user_id = p_user_id;
    END CASE;
    
    -- Log the transaction
    INSERT INTO credit_transactions (user_id, organization_id, campaign_id, transaction_type, channel, credits_amount, description)
    SELECT 
        p_user_id,
        uc.organization_id,
        p_campaign_id,
        'deduction',
        p_channel,
        credits_needed,
        'Credit deduction for ' || p_channel || ' message'
    FROM user_credits uc 
    WHERE uc.user_id = p_user_id;
    
    RETURN TRUE; -- Success
END;
$$ LANGUAGE plpgsql;

-- Function to update default credits for all users (Master Credits)
CREATE OR REPLACE FUNCTION update_default_credits_for_all_users(
    p_sms_credits INTEGER DEFAULT 100,
    p_email_credits INTEGER DEFAULT 100,
    p_whatsapp_credits INTEGER DEFAULT 100,
    p_admin_user_id UUID DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER := 0;
    total_users INTEGER := 0;
BEGIN
    -- Get total user count
    SELECT COUNT(*) INTO total_users FROM users;
    
    -- Update existing users' credits
    UPDATE user_credits 
    SET 
        sms_credits = GREATEST(sms_credits, p_sms_credits),
        email_credits = GREATEST(email_credits, p_email_credits),
        whatsapp_credits = GREATEST(whatsapp_credits, p_whatsapp_credits),
        updated_at = CURRENT_TIMESTAMP
    WHERE 
        sms_credits < p_sms_credits OR 
        email_credits < p_email_credits OR 
        whatsapp_credits < p_whatsapp_credits;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    
    -- Update the default credits configuration
    UPDATE credit_system_config 
    SET 
        config_value = jsonb_build_object(
            'sms_credits', p_sms_credits,
            'email_credits', p_email_credits,
            'whatsapp_credits', p_whatsapp_credits
        ),
        updated_at = CURRENT_TIMESTAMP
    WHERE config_key = 'default_user_credits';
    
    -- Log admin action
    INSERT INTO admin_campaign_management (admin_user_id, organization_id, action_type, details)
    VALUES (
        p_admin_user_id,
        NULL,
        'update_default_credits',
        jsonb_build_object(
            'sms_credits', p_sms_credits,
            'email_credits', p_email_credits,
            'whatsapp_credits', p_whatsapp_credits,
            'users_updated', updated_count,
            'total_users', total_users
        )
    );
    
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate custom pricing (Instruction 18)
CREATE OR REPLACE FUNCTION calculate_credit_pricing(
    p_quantity INTEGER,
    p_channel VARCHAR(50),
    p_price_at_100k DECIMAL(10,2)
)
RETURNS DECIMAL(10,2) AS $$
BEGIN
    -- Formula: Custom Price ($) = (Selected Quantity ÷ 100,000) × Price at 100K (in $)
    RETURN ROUND((p_quantity::DECIMAL / 100000.0) * p_price_at_100k, 2);
END;
$$ LANGUAGE plpgsql;

-- Function to process credit purchase (Stripe Integration)
CREATE OR REPLACE FUNCTION process_credit_purchase(
    p_user_id UUID,
    p_channel VARCHAR(50),
    p_quantity INTEGER,
    p_unit_price DECIMAL(10,4),
    p_total_amount DECIMAL(10,2),
    p_payment_method VARCHAR(50) DEFAULT 'stripe',
    p_stripe_payment_intent_id VARCHAR(255) DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    purchase_id UUID;
    user_org_id UUID;
BEGIN
    -- Get user's organization
    SELECT organization_id INTO user_org_id FROM users WHERE id = p_user_id;
    
    -- Create credit purchase record
    INSERT INTO credit_purchases (
        user_id, organization_id, channel, quantity, unit_price, 
        total_amount, payment_method, stripe_payment_intent_id, payment_status
    ) VALUES (
        p_user_id, user_org_id, p_channel, p_quantity, p_unit_price,
        p_total_amount, p_payment_method, p_stripe_payment_intent_id, 'pending'
    ) RETURNING id INTO purchase_id;
    
    RETURN purchase_id;
END;
$$ LANGUAGE plpgsql;

-- Function to complete credit purchase (after successful payment)
CREATE OR REPLACE FUNCTION complete_credit_purchase(
    p_purchase_id UUID,
    p_transaction_id VARCHAR(255) DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    purchase_record RECORD;
BEGIN
    -- Get purchase details
    SELECT * INTO purchase_record FROM credit_purchases WHERE id = p_purchase_id;
    
    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;
    
    -- Update purchase status
    UPDATE credit_purchases 
    SET 
        payment_status = 'completed',
        transaction_id = p_transaction_id,
        completed_at = CURRENT_TIMESTAMP
    WHERE id = p_purchase_id;
    
    -- Add credits to user account
    CASE purchase_record.channel
        WHEN 'sms' THEN
            UPDATE user_credits SET sms_credits = sms_credits + purchase_record.quantity WHERE user_id = purchase_record.user_id;
        WHEN 'email' THEN
            UPDATE user_credits SET email_credits = email_credits + purchase_record.quantity WHERE user_id = purchase_record.user_id;
        WHEN 'whatsapp' THEN
            UPDATE user_credits SET whatsapp_credits = whatsapp_credits + purchase_record.quantity WHERE user_id = purchase_record.user_id;
    END CASE;
    
    -- Log credit transaction
    INSERT INTO credit_transactions (user_id, organization_id, transaction_type, channel, credits_amount, description)
    VALUES (
        purchase_record.user_id,
        purchase_record.organization_id,
        'bonus',
        purchase_record.channel,
        purchase_record.quantity,
        'Credit purchase: ' || purchase_record.quantity || ' ' || purchase_record.channel || ' credits for $' || purchase_record.total_amount || ' via ' || purchase_record.payment_method
    );
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Function to get user's current plan details
CREATE OR REPLACE FUNCTION get_user_plan_details(p_user_id UUID)
RETURNS TABLE (
    plan_id UUID,
    plan_name VARCHAR(100),
    plan_type VARCHAR(50),
    monthly_price DECIMAL(10,2),
    currency VARCHAR(3),
    features JSONB,
    subscription_status VARCHAR(50),
    start_date TIMESTAMP WITH TIME ZONE,
    end_date TIMESTAMP WITH TIME ZONE,
    auto_renew BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sp.id,
        sp.plan_name,
        sp.plan_type,
        sp.monthly_price,
        sp.currency,
        sp.features,
        us.subscription_status,
        us.start_date,
        us.end_date,
        us.auto_renew
    FROM user_subscriptions us
    JOIN subscription_plans sp ON us.plan_id = sp.id
    WHERE us.user_id = p_user_id
    AND us.subscription_status = 'active'
    ORDER BY us.start_date DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- Function to update plan pricing system-wide
CREATE OR REPLACE FUNCTION update_plan_pricing(
    p_plan_id UUID,
    p_new_price DECIMAL(10,2),
    p_admin_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    plan_name VARCHAR(100);
    affected_users INTEGER := 0;
BEGIN
    -- Get plan name
    SELECT sp.plan_name INTO plan_name FROM subscription_plans sp WHERE sp.id = p_plan_id;
    
    -- Update plan pricing
    UPDATE subscription_plans 
    SET 
        monthly_price = p_new_price,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_plan_id;
    
    -- Get count of affected users
    SELECT COUNT(*) INTO affected_users 
    FROM user_subscriptions us 
    WHERE us.plan_id = p_plan_id AND us.subscription_status = 'active';
    
    -- Log admin action
    INSERT INTO admin_campaign_management (admin_user_id, organization_id, action_type, details)
    VALUES (
        p_admin_user_id,
        NULL,
        'update_plan_pricing',
        jsonb_build_object(
            'plan_id', p_plan_id,
            'plan_name', plan_name,
            'old_price', (SELECT monthly_price FROM subscription_plans WHERE id = p_plan_id),
            'new_price', p_new_price,
            'affected_users', affected_users
        )
    );
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Trigger to auto-generate campaign IDs
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'trigger_generate_campaign_id'
    ) THEN
        CREATE TRIGGER trigger_generate_campaign_id
            BEFORE INSERT ON campaigns
            FOR EACH ROW
            EXECUTE FUNCTION generate_campaign_id();
    END IF;
END $$;

-- Trigger to auto-generate link codes
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'trigger_generate_link_code'
    ) THEN
        CREATE TRIGGER trigger_generate_link_code
            BEFORE INSERT ON campaign_links
            FOR EACH ROW
            EXECUTE FUNCTION generate_link_code();
    END IF;
END $$;

-- Triggers to update updated_at timestamp
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_campaigns_updated_at'
    ) THEN
        CREATE TRIGGER update_campaigns_updated_at
            BEFORE UPDATE ON campaigns
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_customer_segments_updated_at'
    ) THEN
        CREATE TRIGGER update_customer_segments_updated_at
            BEFORE UPDATE ON customer_segments
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_campaign_events_updated_at'
    ) THEN
        CREATE TRIGGER update_campaign_events_updated_at
            BEFORE UPDATE ON campaign_events
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_campaign_templates_updated_at'
    ) THEN
        CREATE TRIGGER update_campaign_templates_updated_at
            BEFORE UPDATE ON campaign_templates
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_user_credits_updated_at'
    ) THEN
        CREATE TRIGGER update_user_credits_updated_at
            BEFORE UPDATE ON user_credits
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- Campaigns table indexes
CREATE INDEX IF NOT EXISTS idx_campaigns_user_id ON campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_organization_id ON campaigns(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_primary_channel ON campaigns(primary_channel);
CREATE INDEX IF NOT EXISTS idx_campaigns_reward_type ON campaigns(reward_type);
CREATE INDEX IF NOT EXISTS idx_campaigns_campaign_id ON campaigns(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_created_at ON campaigns(created_at);
CREATE INDEX IF NOT EXISTS idx_campaigns_validity_dates ON campaigns(valid_up_to, start_date, end_date);

-- Customer segments indexes
CREATE INDEX IF NOT EXISTS idx_customer_segments_organization_id ON customer_segments(organization_id);
CREATE INDEX IF NOT EXISTS idx_customer_segments_segment_id ON customer_segments(segment_id);

-- Campaign events indexes
CREATE INDEX IF NOT EXISTS idx_campaign_events_organization_id ON campaign_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaign_events_dates ON campaign_events(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_campaign_events_type ON campaign_events(event_type);

-- Campaign templates indexes
CREATE INDEX IF NOT EXISTS idx_campaign_templates_event_id ON campaign_templates(event_id);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_organization_id ON campaign_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_type ON campaign_templates(template_type);

-- User credits indexes
CREATE INDEX IF NOT EXISTS idx_user_credits_user_id ON user_credits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credits_organization_id ON user_credits(organization_id);

-- Credit transactions indexes
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_id ON credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_campaign_id ON credit_transactions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_type ON credit_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_created_at ON credit_transactions(created_at);

-- Campaign links indexes
CREATE INDEX IF NOT EXISTS idx_campaign_links_campaign_id ON campaign_links(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_links_link_code ON campaign_links(link_code);

-- Campaign performance indexes
CREATE INDEX IF NOT EXISTS idx_campaign_performance_campaign_id ON campaign_performance(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_performance_date ON campaign_performance(performance_date);
CREATE INDEX IF NOT EXISTS idx_campaign_performance_channel ON campaign_performance(channel);

-- Admin campaign management indexes
CREATE INDEX IF NOT EXISTS idx_admin_campaign_management_admin_id ON admin_campaign_management(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_campaign_management_organization_id ON admin_campaign_management(organization_id);
CREATE INDEX IF NOT EXISTS idx_admin_campaign_management_action_type ON admin_campaign_management(action_type);

-- =====================================================
-- PART 2 COMPLETE
-- Next: Run 016c_campaign_system_part3_foreign_keys.sql
-- =====================================================
