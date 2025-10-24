-- Create feedback system tables (ERROR-FREE VERSION)
-- This migration creates tables with proper error handling and validation

SET search_path TO app, public;

-- Step 1: Drop existing tables if they exist (to start fresh)
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS feedback_templates CASCADE;
DROP TABLE IF EXISTS feedback CASCADE;

-- Step 2: Create feedback table first (no foreign keys initially)
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    customer_id UUID,
    transaction_id UUID,
    pos_order_id VARCHAR(255),
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('sms', 'whatsapp', 'email', 'in_app')),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    feedback_text TEXT,
    sentiment VARCHAR(20) NOT NULL CHECK (sentiment IN ('positive', 'negative', 'neutral')),
    sentiment_score FLOAT NOT NULL CHECK (sentiment_score >= -1 AND sentiment_score <= 1),
    is_redirected_to_review BOOLEAN NOT NULL DEFAULT FALSE,
    review_platform VARCHAR(20) CHECK (review_platform IN ('google', 'zomato', 'swiggy', 'instagram', 'internal')),
    review_url TEXT,
    loyalty_points_awarded INTEGER DEFAULT 0,
    coupon_code VARCHAR(255),
    manager_notified BOOLEAN NOT NULL DEFAULT FALSE,
    manager_notification_sent_at TIMESTAMP,
    customer_segment VARCHAR(255),
    custom_questions JSONB,
    metadata JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 3: Create feedback_templates table
CREATE TABLE IF NOT EXISTS feedback_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    trigger_type VARCHAR(20) NOT NULL CHECK (trigger_type IN ('transaction', 'scheduled', 'manual')),
    trigger_delay INTEGER NOT NULL DEFAULT 30,
    channels TEXT[] NOT NULL DEFAULT ARRAY['sms'],
    rating_style VARCHAR(20) NOT NULL DEFAULT 'stars' CHECK (rating_style IN ('stars', 'emoji', 'slider', 'thumbs')),
    theme JSONB NOT NULL,
    branding JSONB NOT NULL,
    questions JSONB NOT NULL DEFAULT '[]',
    positive_threshold INTEGER NOT NULL DEFAULT 4,
    negative_threshold INTEGER NOT NULL DEFAULT 2,
    positive_actions JSONB NOT NULL,
    negative_actions JSONB NOT NULL,
    customer_segments TEXT[],
    metadata JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 4: Create reviews table
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    customer_id UUID,
    feedback_id UUID,
    platform VARCHAR(20) NOT NULL CHECK (platform IN ('google', 'zomato', 'swiggy', 'instagram', 'internal')),
    platform_review_id VARCHAR(255),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    reviewer_name VARCHAR(255),
    reviewer_email VARCHAR(255),
    reviewer_phone VARCHAR(255),
    review_url TEXT,
    sentiment VARCHAR(20) NOT NULL CHECK (sentiment IN ('positive', 'negative', 'neutral')),
    sentiment_score FLOAT NOT NULL CHECK (sentiment_score >= -1 AND sentiment_score <= 1),
    sentiment_analysis JSONB NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    is_responded BOOLEAN NOT NULL DEFAULT FALSE,
    response_text TEXT,
    response_date TIMESTAMP,
    helpful_votes INTEGER NOT NULL DEFAULT 0,
    total_votes INTEGER NOT NULL DEFAULT 0,
    metadata JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 5: Verify tables were created successfully
DO $$
BEGIN
    -- Check if feedback table exists and has required columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'feedback') THEN
        RAISE EXCEPTION 'feedback table was not created';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feedback' AND column_name = 'organization_id') THEN
        RAISE EXCEPTION 'organization_id column missing from feedback table';
    END IF;

    -- Check if feedback_templates table exists and has required columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'feedback_templates') THEN
        RAISE EXCEPTION 'feedback_templates table was not created';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feedback_templates' AND column_name = 'organization_id') THEN
        RAISE EXCEPTION 'organization_id column missing from feedback_templates table';
    END IF;

    -- Check if reviews table exists and has required columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'reviews') THEN
        RAISE EXCEPTION 'reviews table was not created';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'organization_id') THEN
        RAISE EXCEPTION 'organization_id column missing from reviews table';
    END IF;

    RAISE NOTICE 'All tables created successfully with required columns';
END $$;

-- Step 6: Add foreign key constraints only if referenced tables exist
DO $$ 
BEGIN
    -- Add foreign key to feedback table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_feedback_organization') THEN
        ALTER TABLE feedback ADD CONSTRAINT fk_feedback_organization 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added foreign key constraint to feedback.organization_id';
    ELSE
        RAISE NOTICE 'organizations table not found, skipping foreign key constraint for feedback.organization_id';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'customers')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_feedback_customer') THEN
        ALTER TABLE feedback ADD CONSTRAINT fk_feedback_customer 
            FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
        RAISE NOTICE 'Added foreign key constraint to feedback.customer_id';
    ELSE
        RAISE NOTICE 'customers table not found, skipping foreign key constraint for feedback.customer_id';
    END IF;
END $$;

DO $$ 
BEGIN
    -- Add foreign key to feedback_templates table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_feedback_templates_organization') THEN
        ALTER TABLE feedback_templates ADD CONSTRAINT fk_feedback_templates_organization 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added foreign key constraint to feedback_templates.organization_id';
    ELSE
        RAISE NOTICE 'organizations table not found, skipping foreign key constraint for feedback_templates.organization_id';
    END IF;
END $$;

DO $$ 
BEGIN
    -- Add foreign key to reviews table
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_reviews_organization') THEN
        ALTER TABLE reviews ADD CONSTRAINT fk_reviews_organization 
            FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added foreign key constraint to reviews.organization_id';
    ELSE
        RAISE NOTICE 'organizations table not found, skipping foreign key constraint for reviews.organization_id';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'customers')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_reviews_customer') THEN
        ALTER TABLE reviews ADD CONSTRAINT fk_reviews_customer 
            FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
        RAISE NOTICE 'Added foreign key constraint to reviews.customer_id';
    ELSE
        RAISE NOTICE 'customers table not found, skipping foreign key constraint for reviews.customer_id';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'feedback')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_reviews_feedback') THEN
        ALTER TABLE reviews ADD CONSTRAINT fk_reviews_feedback 
            FOREIGN KEY (feedback_id) REFERENCES feedback(id) ON DELETE SET NULL;
        RAISE NOTICE 'Added foreign key constraint to reviews.feedback_id';
    ELSE
        RAISE NOTICE 'feedback table not found, skipping foreign key constraint for reviews.feedback_id';
    END IF;
END $$;

-- Step 7: Create indexes for feedback table
CREATE INDEX IF NOT EXISTS idx_feedback_organization_id ON feedback(organization_id);
CREATE INDEX IF NOT EXISTS idx_feedback_customer_id ON feedback(customer_id);
CREATE INDEX IF NOT EXISTS idx_feedback_transaction_id ON feedback(transaction_id);
CREATE INDEX IF NOT EXISTS idx_feedback_rating ON feedback(rating);
CREATE INDEX IF NOT EXISTS idx_feedback_sentiment ON feedback(sentiment);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);
CREATE INDEX IF NOT EXISTS idx_feedback_org_created ON feedback(organization_id, created_at);

-- Step 8: Create indexes for feedback_templates table
CREATE INDEX IF NOT EXISTS idx_feedback_templates_organization_id ON feedback_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_feedback_templates_is_active ON feedback_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_feedback_templates_is_default ON feedback_templates(is_default);
CREATE INDEX IF NOT EXISTS idx_feedback_templates_trigger_type ON feedback_templates(trigger_type);

-- Step 9: Create indexes for reviews table
CREATE INDEX IF NOT EXISTS idx_reviews_organization_id ON reviews(organization_id);
CREATE INDEX IF NOT EXISTS idx_reviews_platform ON reviews(platform);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON reviews(sentiment);
CREATE INDEX IF NOT EXISTS idx_reviews_platform_review_id ON reviews(platform_review_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at);
CREATE INDEX IF NOT EXISTS idx_reviews_org_platform ON reviews(organization_id, platform);
CREATE INDEX IF NOT EXISTS idx_reviews_org_created ON reviews(organization_id, created_at);

-- Step 10: Create triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_feedback_updated_at') THEN
        CREATE TRIGGER update_feedback_updated_at BEFORE UPDATE ON feedback
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_feedback_templates_updated_at') THEN
        CREATE TRIGGER update_feedback_templates_updated_at BEFORE UPDATE ON feedback_templates
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_reviews_updated_at') THEN
        CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON reviews
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Step 11: Insert default feedback template for existing organizations
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations') THEN
        INSERT INTO feedback_templates (
            organization_id,
            name,
            description,
            is_active,
            is_default,
            trigger_type,
            trigger_delay,
            channels,
            rating_style,
            theme,
            branding,
            questions,
            positive_threshold,
            negative_threshold,
            positive_actions,
            negative_actions
        )
        SELECT 
            o.id as organization_id,
            'Default Feedback Template' as name,
            'Default template for collecting customer feedback' as description,
            TRUE as is_active,
            TRUE as is_default,
            'transaction' as trigger_type,
            30 as trigger_delay,
            ARRAY['sms', 'whatsapp'] as channels,
            'stars' as rating_style,
            jsonb_build_object(
                'primaryColor', '#3B82F6',
                'secondaryColor', '#1E40AF',
                'backgroundColor', '#FFFFFF',
                'textColor', '#1F2937',
                'logoUrl', null
            ) as theme,
            jsonb_build_object(
                'logoUrl', null,
                'companyName', o.name,
                'customMessage', 'Thank you for choosing us!',
                'footerText', 'We appreciate your feedback'
            ) as branding,
            jsonb_build_array(
                jsonb_build_object(
                    'id', 'rating',
                    'type', 'rating',
                    'question', 'How would you rate your overall experience?',
                    'required', true,
                    'placeholder', 'Select a rating'
                ),
                jsonb_build_object(
                    'id', 'feedback',
                    'type', 'text',
                    'question', 'Please share any additional comments',
                    'required', false,
                    'placeholder', 'Tell us about your experience...'
                )
            ) as questions,
            4 as positive_threshold,
            2 as negative_threshold,
            jsonb_build_object(
                'redirectToReview', true,
                'reviewPlatform', 'google',
                'awardLoyaltyPoints', true,
                'loyaltyPointsAmount', 10,
                'sendCoupon', true,
                'couponTemplateId', null
            ) as positive_actions,
            jsonb_build_object(
                'notifyManager', true,
                'notificationChannels', jsonb_build_array('email', 'whatsapp'),
                'managerEmails', jsonb_build_array(),
                'managerPhones', jsonb_build_array(),
                'autoResponse', true,
                'autoResponseMessage', 'Thank you for your feedback. We will review your concerns and get back to you soon.'
            ) as negative_actions
        FROM organizations o
        WHERE NOT EXISTS (
            SELECT 1 FROM feedback_templates ft 
            WHERE ft.organization_id = o.id AND ft.is_default = TRUE
        );
        
        RAISE NOTICE 'Default feedback templates inserted for existing organizations';
    ELSE
        RAISE NOTICE 'organizations table not found, skipping default template insertion';
    END IF;
END $$;

-- Step 12: Add comments for documentation
COMMENT ON TABLE feedback IS 'Stores customer feedback submissions with sentiment analysis and action tracking';
COMMENT ON TABLE feedback_templates IS 'Configurable templates for feedback collection with branding and automation rules';
COMMENT ON TABLE reviews IS 'Unified storage for reviews from multiple platforms with sentiment analysis';

COMMENT ON COLUMN feedback.sentiment_score IS 'Sentiment score from -1 (negative) to 1 (positive)';
COMMENT ON COLUMN feedback.is_redirected_to_review IS 'Whether customer was redirected to external review platform';
COMMENT ON COLUMN feedback.loyalty_points_awarded IS 'Loyalty points awarded for positive feedback';
COMMENT ON COLUMN feedback.manager_notified IS 'Whether manager was notified of negative feedback';

COMMENT ON COLUMN feedback_templates.trigger_delay IS 'Delay in minutes before sending feedback request after transaction';
COMMENT ON COLUMN feedback_templates.channels IS 'Array of communication channels: sms, whatsapp, email';
COMMENT ON COLUMN feedback_templates.positive_threshold IS 'Rating threshold for positive actions (default: 4)';
COMMENT ON COLUMN feedback_templates.negative_threshold IS 'Rating threshold for negative actions (default: 2)';

COMMENT ON COLUMN reviews.sentiment_analysis IS 'Detailed sentiment analysis including aspects and emotions';
COMMENT ON COLUMN reviews.platform_review_id IS 'External platform review identifier';
COMMENT ON COLUMN reviews.is_responded IS 'Whether business has responded to this review';

-- Step 13: Final verification
DO $$
DECLARE
    feedback_count INTEGER;
    templates_count INTEGER;
    reviews_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO feedback_count FROM information_schema.tables WHERE table_name = 'feedback';
    SELECT COUNT(*) INTO templates_count FROM information_schema.tables WHERE table_name = 'feedback_templates';
    SELECT COUNT(*) INTO reviews_count FROM information_schema.tables WHERE table_name = 'reviews';
    
    RAISE NOTICE 'Migration completed successfully!';
    RAISE NOTICE 'Tables created: feedback=%, feedback_templates=%, reviews=%', feedback_count, templates_count, reviews_count;
    
    IF feedback_count = 1 AND templates_count = 1 AND reviews_count = 1 THEN
        RAISE NOTICE 'All feedback system tables created successfully!';
    ELSE
        RAISE EXCEPTION 'Some tables were not created properly';
    END IF;
END $$;
