-- =====================================================
-- CAMPAIGN SYSTEM MIGRATION - PART 3: FOREIGN KEY CONSTRAINTS
-- Instructions 1-16 Implementation
-- =====================================================

-- Set search path to app schema
SET search_path TO app, public;

-- =====================================================
-- FOREIGN KEY CONSTRAINTS
-- =====================================================

-- Campaigns table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaigns_user_id_fkey'
    ) THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_user_id_fkey 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaigns_organization_id_fkey'
    ) THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Customer segments table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'customer_segments_organization_id_fkey'
    ) THEN
        ALTER TABLE customer_segments ADD CONSTRAINT customer_segments_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Campaign events table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_events_organization_id_fkey'
    ) THEN
        ALTER TABLE campaign_events ADD CONSTRAINT campaign_events_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_events_created_by_fkey'
    ) THEN
        ALTER TABLE campaign_events ADD CONSTRAINT campaign_events_created_by_fkey 
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Campaign templates table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_templates_event_id_fkey'
    ) THEN
        ALTER TABLE campaign_templates ADD CONSTRAINT campaign_templates_event_id_fkey 
            FOREIGN KEY (event_id) REFERENCES campaign_events(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_templates_organization_id_fkey'
    ) THEN
        ALTER TABLE campaign_templates ADD CONSTRAINT campaign_templates_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- User credits table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'user_credits_user_id_fkey'
    ) THEN
        ALTER TABLE user_credits ADD CONSTRAINT user_credits_user_id_fkey 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'user_credits_organization_id_fkey'
    ) THEN
        ALTER TABLE user_credits ADD CONSTRAINT user_credits_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Credit transactions table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_transactions_user_id_fkey'
    ) THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_user_id_fkey 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_transactions_organization_id_fkey'
    ) THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_transactions_campaign_id_fkey'
    ) THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_campaign_id_fkey 
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Campaign links table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_links_campaign_id_fkey'
    ) THEN
        ALTER TABLE campaign_links ADD CONSTRAINT campaign_links_campaign_id_fkey 
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Campaign performance table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_performance_campaign_id_fkey'
    ) THEN
        ALTER TABLE campaign_performance ADD CONSTRAINT campaign_performance_campaign_id_fkey 
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Admin campaign management table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'admin_campaign_management_admin_user_id_fkey'
    ) THEN
        ALTER TABLE admin_campaign_management ADD CONSTRAINT admin_campaign_management_admin_user_id_fkey 
            FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'admin_campaign_management_organization_id_fkey'
    ) THEN
        ALTER TABLE admin_campaign_management ADD CONSTRAINT admin_campaign_management_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Credit system config table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_system_config_created_by_fkey'
    ) THEN
        ALTER TABLE credit_system_config ADD CONSTRAINT credit_system_config_created_by_fkey 
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Subscription plans table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'subscription_plans_created_by_fkey'
    ) THEN
        ALTER TABLE subscription_plans ADD CONSTRAINT subscription_plans_created_by_fkey 
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- User subscriptions table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'user_subscriptions_user_id_fkey'
    ) THEN
        ALTER TABLE user_subscriptions ADD CONSTRAINT user_subscriptions_user_id_fkey 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'user_subscriptions_plan_id_fkey'
    ) THEN
        ALTER TABLE user_subscriptions ADD CONSTRAINT user_subscriptions_plan_id_fkey 
            FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Credit purchases table foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_purchases_user_id_fkey'
    ) THEN
        ALTER TABLE credit_purchases ADD CONSTRAINT credit_purchases_user_id_fkey 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_purchases_organization_id_fkey'
    ) THEN
        ALTER TABLE credit_purchases ADD CONSTRAINT credit_purchases_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL;
    END IF;
END $$;

-- =====================================================
-- ADDITIONAL CONSTRAINTS
-- =====================================================

-- Ensure campaign validity dates are logical
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaigns_valid_dates_check'
    ) THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_valid_dates_check 
            CHECK (
                (validity_mode = 'present' AND valid_up_to IS NOT NULL AND start_date IS NULL AND end_date IS NULL) OR
                (validity_mode = 'future' AND start_date IS NOT NULL AND end_date IS NOT NULL AND start_date <= end_date AND valid_up_to IS NULL)
            );
    END IF;
END $$;

-- Ensure contact number is provided when display_contact_number is true
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaigns_contact_number_check'
    ) THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_contact_number_check 
            CHECK (
                (display_contact_number = false) OR 
                (display_contact_number = true AND contact_number IS NOT NULL AND LENGTH(contact_number) >= 10)
            );
    END IF;
END $$;

-- Ensure campaign link is provided when status is published
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaigns_published_link_check'
    ) THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_published_link_check 
            CHECK (
                (status != 'published') OR 
                (status = 'published' AND campaign_link IS NOT NULL)
            );
    END IF;
END $$;

-- Ensure SMS message is provided for SMS campaigns
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaigns_sms_message_check'
    ) THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_sms_message_check 
            CHECK (
                (primary_channel != 'sms') OR 
                (primary_channel = 'sms' AND sms_message IS NOT NULL)
            );
    END IF;
END $$;

-- Ensure event end date is after start date
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_events_dates_check'
    ) THEN
        ALTER TABLE campaign_events ADD CONSTRAINT campaign_events_dates_check 
            CHECK (end_date >= start_date);
    END IF;
END $$;

-- Ensure credits are non-negative
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'user_credits_non_negative_check'
    ) THEN
        ALTER TABLE user_credits ADD CONSTRAINT user_credits_non_negative_check 
            CHECK (sms_credits >= 0 AND email_credits >= 0 AND whatsapp_credits >= 0);
    END IF;
END $$;

-- Ensure credit transaction amounts are positive
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'credit_transactions_positive_check'
    ) THEN
        ALTER TABLE credit_transactions ADD CONSTRAINT credit_transactions_positive_check 
            CHECK (credits_amount > 0);
    END IF;
END $$;

-- Ensure performance counts are non-negative
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'campaign_performance_non_negative_check'
    ) THEN
        ALTER TABLE campaign_performance ADD CONSTRAINT campaign_performance_non_negative_check 
            CHECK (
                sent_count >= 0 AND 
                delivered_count >= 0 AND 
                opened_count >= 0 AND 
                clicked_count >= 0 AND 
                converted_count >= 0 AND
                delivered_count <= sent_count AND
                opened_count <= delivered_count AND
                clicked_count <= opened_count AND
                converted_count <= clicked_count
            );
    END IF;
END $$;

-- =====================================================
-- PART 3 COMPLETE
-- Next: Run 016d_campaign_system_part4_initial_data.sql
-- =====================================================
