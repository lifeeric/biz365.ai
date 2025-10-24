-- =====================================================
-- CAMPAIGN SYSTEM MIGRATION - PART 4: INITIAL DATA & COMMENTS
-- Instructions 1-16 Implementation
-- =====================================================

-- =====================================================
-- INITIAL DATA SETUP
-- =====================================================

-- Ensure we target the app schema first so prior tables are visible
SET search_path TO app, public;

-- Check prerequisites before inserting data
DO $$
DECLARE
    org_count INTEGER := 0;
    user_count INTEGER := 0;
    org_table_exists BOOLEAN := FALSE;
    user_table_exists BOOLEAN := FALSE;
BEGIN
    -- Check if tables exist first
    SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'organizations'
    ) INTO org_table_exists;
    
    SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
    ) INTO user_table_exists;
    
    -- Count records if tables exist
    IF org_table_exists THEN
        SELECT COUNT(*) INTO org_count FROM organizations;
    END IF;
    
    IF user_table_exists THEN
        SELECT COUNT(*) INTO user_count FROM users;
    END IF;
    
    RAISE NOTICE 'Data Setup: Found % organizations and % users', org_count, user_count;
    
    IF NOT org_table_exists THEN
        RAISE WARNING 'Organizations table does not exist. Customer segments will not be created.';
    ELSIF org_count = 0 THEN
        RAISE WARNING 'No organizations found. Customer segments will not be created.';
    END IF;
    
    IF NOT user_table_exists THEN
        RAISE WARNING 'Users table does not exist. User credits will not be initialized.';
    ELSIF user_count = 0 THEN
        RAISE WARNING 'No users found. User credits will not be initialized.';
    END IF;
END $$;

-- Initialize customer segments for all existing organizations (Instruction 5)
-- Only run if organizations table exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'organizations'
    ) THEN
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
        WHERE o.id IS NOT NULL
        AND NOT EXISTS (
            SELECT 1 FROM customer_segments cs 
            WHERE cs.organization_id = o.id 
            AND cs.segment_id = segment_data.segment_id
        );
        
        RAISE NOTICE 'Customer segments initialization completed';
    ELSE
        RAISE NOTICE 'Skipping customer segments initialization - organizations table does not exist';
    END IF;
END $$;

-- Initialize user credits for ALL existing users (Instruction 15)
-- Every user gets default credits: 100 SMS, 100 Email, 100 WhatsApp
-- This is independent of organization membership
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
    ) THEN
        -- Insert credits for ALL users (with or without organization)
        INSERT INTO user_credits (user_id, organization_id, sms_credits, email_credits, whatsapp_credits)
        SELECT 
            u.id,
            u.organization_id, -- Can be NULL - that's fine
            100, -- Default SMS credits
            100, -- Default Email credits
            100  -- Default WhatsApp credits
        FROM users u
        WHERE NOT EXISTS (
            SELECT 1 FROM user_credits uc 
            WHERE uc.user_id = u.id
        );
        
        RAISE NOTICE 'User credits initialization completed - ALL users now have default credits';
    ELSE
        RAISE NOTICE 'Skipping user credits initialization - users table does not exist';
    END IF;
END $$;

-- Log results of customer segments creation
DO $$
DECLARE
    segments_created INTEGER := 0;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'customer_segments'
    ) THEN
        SELECT COUNT(*) INTO segments_created FROM customer_segments;
    END IF;
    RAISE NOTICE 'Customer segments: % segments created successfully', segments_created;
END $$;

-- Log information about users without organization_id
DO $$
DECLARE
    users_without_org INTEGER := 0;
    total_users INTEGER := 0;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
    ) THEN
        SELECT COUNT(*) INTO total_users FROM users;
        SELECT COUNT(*) INTO users_without_org
        FROM users 
        WHERE organization_id IS NULL;
        
        RAISE NOTICE 'User Statistics: % total users, % without organization_id', total_users, users_without_org;
        RAISE NOTICE 'All users have received their default credits (100 SMS, 100 Email, 100 WhatsApp)';
        RAISE NOTICE 'Organization_id is optional for basic credit functionality';
    END IF;
END $$;

-- Log results of user credits initialization
DO $$
DECLARE
    credits_created INTEGER := 0;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_credits'
    ) THEN
        SELECT COUNT(*) INTO credits_created FROM user_credits;
    END IF;
    RAISE NOTICE 'User credits: % user credit records created successfully', credits_created;
END $$;

-- =====================================================
-- INITIALIZE CREDIT SYSTEM CONFIGURATION
-- =====================================================

-- Initialize default credit system settings (Admin-configurable)
INSERT INTO credit_system_config (config_key, config_value, description, is_active)
VALUES 
    ('sms_credit_settings', 
     '{"chars_per_credit": 50, "credits_per_use": 1}', 
     'SMS credit configuration: 50 characters = 1 credit, 1 credit per SMS message', 
     true),
    
    ('email_credit_settings', 
     '{"credits_per_use": 1}', 
     'Email credit configuration: 1 credit per email message', 
     true),
    
    ('whatsapp_credit_settings', 
     '{"credits_per_use": 1}', 
     'WhatsApp credit configuration: 1 credit per WhatsApp message', 
     true),
    
    ('credit_pricing_settings', 
     '{"sms_credit_price": 0.01, "email_credit_price": 0.02, "whatsapp_credit_price": 0.03, "currency": "USD"}', 
     'Credit pricing configuration for refills via payment gateway', 
     true),
    
    ('default_user_credits', 
     '{"sms_credits": 100, "email_credits": 100, "whatsapp_credits": 100}', 
     'Default credits given to new users upon account creation', 
     true)
ON CONFLICT (config_key) DO NOTHING;

-- Log credit system configuration
DO $$
DECLARE
    config_count INTEGER := 0;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'credit_system_config'
    ) THEN
        SELECT COUNT(*) INTO config_count FROM credit_system_config;
    END IF;
    RAISE NOTICE 'Credit system configuration: % settings initialized', config_count;
END $$;

-- =====================================================
-- INITIALIZE SUBSCRIPTION PLANS
-- =====================================================

-- Create default subscription plans (Instruction 20)
INSERT INTO subscription_plans (plan_name, plan_type, monthly_price, currency, features, is_active)
VALUES 
    ('Free Plan', 'free', 0.00, 'USD', 
     '{"max_campaigns": 10, "max_contacts": 1000, "support_level": "community", "features": ["basic_campaigns", "email_support"]}', 
     true),
    
    ('Professional Plan', 'paid', 100.00, 'USD', 
     '{"max_campaigns": -1, "max_contacts": -1, "support_level": "priority", "features": ["unlimited_campaigns", "priority_support", "advanced_analytics", "custom_templates"]}', 
     true),
    
    ('Enterprise Plan', 'enterprise', 500.00, 'USD', 
     '{"max_campaigns": -1, "max_contacts": -1, "support_level": "dedicated", "features": ["unlimited_campaigns", "dedicated_support", "advanced_analytics", "custom_templates", "white_label", "api_access"]}', 
     true)
ON CONFLICT DO NOTHING;

-- Log subscription plans
DO $$
DECLARE
    plans_count INTEGER := 0;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'subscription_plans'
    ) THEN
        SELECT COUNT(*) INTO plans_count FROM subscription_plans;
    END IF;
    RAISE NOTICE 'Subscription plans: % plans initialized', plans_count;
END $$;

-- =====================================================
-- INITIALIZE DEFAULT USER SUBSCRIPTIONS
-- =====================================================

-- Assign Free Plan to all existing users
DO $$
DECLARE
    free_plan_id UUID;
    users_updated INTEGER := 0;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
    ) AND EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'subscription_plans'
    ) THEN
        -- Get Free Plan ID
        SELECT id INTO free_plan_id FROM subscription_plans WHERE plan_type = 'free' AND is_active = true LIMIT 1;
        
        IF free_plan_id IS NOT NULL THEN
            -- Assign Free Plan to all users who don't have a subscription
            INSERT INTO user_subscriptions (user_id, plan_id, subscription_status, auto_renew)
            SELECT u.id, free_plan_id, 'active', false
            FROM users u
            WHERE NOT EXISTS (
                SELECT 1 FROM user_subscriptions us 
                WHERE us.user_id = u.id AND us.subscription_status = 'active'
            );
            
            GET DIAGNOSTICS users_updated = ROW_COUNT;
            RAISE NOTICE 'User subscriptions: % users assigned to Free Plan', users_updated;
        END IF;
    END IF;
END $$;

-- =====================================================
-- ENHANCED CREDIT PRICING CONFIGURATION (Instruction 18)
-- =====================================================

-- Update credit pricing with standard presets
UPDATE credit_system_config 
SET config_value = '{
    "sms_credit_price": 0.0022546,
    "email_credit_price": 0.0013528,
    "whatsapp_credit_price": 0.0022546,
    "currency": "USD",
    "standard_presets": {
        "sms": {
            "25000": 56.37,
            "50000": 112.73,
            "100000": 225.46
        },
        "email": {
            "25000": 33.82,
            "50000": 67.64,
            "100000": 135.28
        },
        "whatsapp": {
            "25000": 56.37,
            "50000": 112.73,
            "100000": 225.46
        }
    }
}',
updated_at = CURRENT_TIMESTAMP
WHERE config_key = 'credit_pricing_settings';

-- Log enhanced pricing configuration
DO $$
BEGIN
    RAISE NOTICE 'Enhanced credit pricing: Standard presets configured (25K, 50K, 100K)';
    RAISE NOTICE 'Pricing formula: Custom Price ($) = (Quantity ÷ 100,000) × Price at 100K';
END $$;

-- =====================================================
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
COMMENT ON TABLE credit_system_config IS 'Admin-configurable credit system settings and pricing';
COMMENT ON TABLE subscription_plans IS 'Admin-configurable subscription plans with pricing and features';
COMMENT ON TABLE user_subscriptions IS 'User plan assignments and subscription status tracking';
COMMENT ON TABLE credit_purchases IS 'Credit purchase transactions for payment gateway integration';

DO $$
DECLARE
    func RECORD;
    target RECORD;
BEGIN
    FOR func IN
        SELECT * FROM (VALUES
            ('generate_campaign_id', 'Generates unique campaign IDs in format: BIZ-YYYY-MM-DD-XXX'),
            ('generate_link_code', 'Generates unique 5-character link codes for campaigns'),
            ('update_updated_at_column', 'Automatically updates the updated_at timestamp on record updates'),
            ('calculate_sms_credits', 'Calculates SMS credits based on admin-configured characters per credit'),
            ('get_credit_usage_per_channel', 'Gets credit usage per channel based on admin configuration'),
            ('deduct_user_credits', 'Deducts credits from user balance with real-time validation and transaction logging'),
            ('update_default_credits_for_all_users', 'Updates default credits for all users system-wide (Master Credits)'),
            ('calculate_credit_pricing', 'Calculates custom credit pricing using admin-configured formula'),
            ('process_credit_purchase', 'Processes credit purchase transactions for payment gateway integration'),
            ('complete_credit_purchase', 'Completes credit purchase and adds credits to user account'),
            ('get_user_plan_details', 'Retrieves user current subscription plan details'),
            ('update_plan_pricing', 'Updates plan pricing system-wide with audit logging')
        ) AS v(function_name, comment_text)
    LOOP
        FOR target IN
            SELECT 
                n.nspname,
                p.proname,
                pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_args
            FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE p.proname = func.function_name
              AND n.nspname IN ('app', 'public')
        LOOP
            EXECUTE format(
                'COMMENT ON FUNCTION %I.%I(%s) IS %L',
                target.nspname,
                target.proname,
                target.identity_args,
                func.comment_text
            );
        END LOOP;
    END LOOP;
END $$;

-- =====================================================
-- COLUMN COMMENTS
-- =====================================================

-- Campaigns table column comments
COMMENT ON COLUMN campaigns.campaign_id IS 'Auto-generated unique campaign identifier (e.g., BIZ-2025-01-15-001)';
COMMENT ON COLUMN campaigns.campaign_name IS 'User-defined campaign name for internal reference';
COMMENT ON COLUMN campaigns.campaign_title IS 'Campaign title displayed to customers';
COMMENT ON COLUMN campaigns.campaign_description IS 'Campaign description displayed to customers';
COMMENT ON COLUMN campaigns.reward_type IS 'Type of reward: no_discount, free_item, discount_price, discount_percentage';
COMMENT ON COLUMN campaigns.reward_config IS 'JSON configuration for reward-specific settings';
COMMENT ON COLUMN campaigns.validity_mode IS 'Campaign validity mode: present (starts now) or future (scheduled)';
COMMENT ON COLUMN campaigns.display_contact_number IS 'Whether to display contact number in campaign';
COMMENT ON COLUMN campaigns.primary_channel IS 'Primary communication channel: sms, email, whatsapp';
COMMENT ON COLUMN campaigns.target_audience IS 'JSON configuration for target audience selection';
COMMENT ON COLUMN campaigns.sms_message IS 'SMS-specific message content';
COMMENT ON COLUMN campaigns.sms_credits_used IS 'Number of SMS credits consumed by this campaign';

-- Customer segments table column comments
COMMENT ON COLUMN customer_segments.segment_id IS 'Unique segment identifier within organization';
COMMENT ON COLUMN customer_segments.segment_name IS 'Human-readable segment name';
COMMENT ON COLUMN customer_segments.customer_count IS 'Number of customers in this segment';

-- Campaign events table column comments
COMMENT ON COLUMN campaign_events.event_type IS 'Type of event: festival, custom, weekly';
COMMENT ON COLUMN campaign_events.is_active IS 'Whether the event is currently active';

-- Campaign templates table column comments
COMMENT ON COLUMN campaign_templates.template_type IS 'Type of template: no_discount, free_item, discount_price, discount_percentage';
COMMENT ON COLUMN campaign_templates.sms_content IS 'SMS-optimized template content';
COMMENT ON COLUMN campaign_templates.email_content IS 'Email-optimized template content (JSON)';
COMMENT ON COLUMN campaign_templates.whatsapp_content IS 'WhatsApp-optimized template content (JSON)';

-- User credits table column comments
COMMENT ON COLUMN user_credits.organization_id IS 'Optional organization reference (can be NULL)';
COMMENT ON COLUMN user_credits.sms_credits IS 'Available SMS credits (50 chars = 1 credit) - Default: 100';
COMMENT ON COLUMN user_credits.email_credits IS 'Available email credits (1 email = 1 credit) - Default: 100';
COMMENT ON COLUMN user_credits.whatsapp_credits IS 'Available WhatsApp credits (1 message = 1 credit) - Default: 100';

-- Credit transactions table column comments
COMMENT ON COLUMN credit_transactions.transaction_type IS 'Type of transaction: deduction, refund, bonus, initial';
COMMENT ON COLUMN credit_transactions.channel IS 'Channel affected: sms, email, whatsapp';
COMMENT ON COLUMN credit_transactions.credits_amount IS 'Number of credits involved in transaction';

-- Campaign links table column comments
COMMENT ON COLUMN campaign_links.link_code IS 'Unique 5-character link code';
COMMENT ON COLUMN campaign_links.full_url IS 'Complete campaign URL';
COMMENT ON COLUMN campaign_links.qr_code_url IS 'QR code image URL for the campaign link';
COMMENT ON COLUMN campaign_links.click_count IS 'Number of times the link has been clicked';

-- Campaign performance table column comments
COMMENT ON COLUMN campaign_performance.performance_date IS 'Date for which performance metrics are recorded';
COMMENT ON COLUMN campaign_performance.channel IS 'Channel for performance metrics: sms, email, whatsapp';
COMMENT ON COLUMN campaign_performance.sent_count IS 'Number of messages sent';
COMMENT ON COLUMN campaign_performance.delivered_count IS 'Number of messages delivered';
COMMENT ON COLUMN campaign_performance.opened_count IS 'Number of messages opened';
COMMENT ON COLUMN campaign_performance.clicked_count IS 'Number of messages clicked';
COMMENT ON COLUMN campaign_performance.converted_count IS 'Number of conversions';

-- Admin campaign management table column comments
COMMENT ON COLUMN admin_campaign_management.action_type IS 'Type of admin action performed';
COMMENT ON COLUMN admin_campaign_management.target_id IS 'ID of the target object (campaign, event, etc.)';
COMMENT ON COLUMN admin_campaign_management.details IS 'Additional details about the action (JSON)';

-- Credit system config table column comments
COMMENT ON COLUMN credit_system_config.config_key IS 'Unique configuration key (e.g., sms_credit_settings, credit_pricing_settings)';
COMMENT ON COLUMN credit_system_config.config_value IS 'Configuration value in JSON format';
COMMENT ON COLUMN credit_system_config.description IS 'Human-readable description of the configuration';
COMMENT ON COLUMN credit_system_config.is_active IS 'Whether this configuration is currently active';
COMMENT ON COLUMN credit_system_config.created_by IS 'Admin user who created this configuration';

-- Subscription plans table column comments
COMMENT ON COLUMN subscription_plans.plan_name IS 'Display name of the subscription plan';
COMMENT ON COLUMN subscription_plans.plan_type IS 'Type of plan: free, paid, premium, enterprise';
COMMENT ON COLUMN subscription_plans.monthly_price IS 'Monthly subscription price in specified currency';
COMMENT ON COLUMN subscription_plans.currency IS 'Currency code for pricing (USD, EUR, etc.)';
COMMENT ON COLUMN subscription_plans.features IS 'JSON object containing plan features and limits';
COMMENT ON COLUMN subscription_plans.is_active IS 'Whether this plan is currently available for subscription';
COMMENT ON COLUMN subscription_plans.created_by IS 'Admin user who created this plan';

-- User subscriptions table column comments
COMMENT ON COLUMN user_subscriptions.plan_id IS 'Reference to subscription plan';
COMMENT ON COLUMN user_subscriptions.subscription_status IS 'Current status: active, inactive, cancelled, expired';
COMMENT ON COLUMN user_subscriptions.start_date IS 'When the subscription became active';
COMMENT ON COLUMN user_subscriptions.end_date IS 'When the subscription expires (NULL for ongoing)';
COMMENT ON COLUMN user_subscriptions.auto_renew IS 'Whether subscription automatically renews';

-- Credit purchases table column comments
COMMENT ON COLUMN credit_purchases.channel IS 'Credit channel: sms, email, whatsapp';
COMMENT ON COLUMN credit_purchases.quantity IS 'Number of credits purchased';
COMMENT ON COLUMN credit_purchases.unit_price IS 'Price per credit';
COMMENT ON COLUMN credit_purchases.total_amount IS 'Total amount paid for the purchase';
COMMENT ON COLUMN credit_purchases.payment_method IS 'Payment method used: stripe, paypal, etc.';
COMMENT ON COLUMN credit_purchases.payment_status IS 'Payment status: pending, completed, failed, refunded';
COMMENT ON COLUMN credit_purchases.stripe_payment_intent_id IS 'Stripe payment intent ID for tracking';
COMMENT ON COLUMN credit_purchases.transaction_id IS 'External transaction ID';
COMMENT ON COLUMN credit_purchases.completed_at IS 'When payment was completed';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Campaign System Migration Complete!';
    RAISE NOTICE 'All 4 parts have been successfully executed:';
    RAISE NOTICE 'Part 1: Core Tables and Basic Structure';
    RAISE NOTICE 'Part 2: Functions, Triggers, and Indexes';
    RAISE NOTICE 'Part 3: Foreign Key Constraints';
    RAISE NOTICE 'Part 4: Initial Data and Comments';
    RAISE NOTICE 'Campaign system is now ready for use!';
END $$;
