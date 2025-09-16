-- Simplified Reviews System for biz365_user
-- This version avoids complex functions that require superuser privileges

-- Check if tables exist and create only if they don't
DO $$
BEGIN
    -- Create establishments table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'establishments') THEN
        CREATE TABLE app.establishments (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID REFERENCES app.users(id) ON DELETE CASCADE,
            name VARCHAR(255) NOT NULL,
            address TEXT,
            phone VARCHAR(50),
            website VARCHAR(255),
            google_place_id VARCHAR(255),
            latitude DECIMAL(10, 8),
            longitude DECIMAL(11, 8),
            is_active BOOLEAN NOT NULL DEFAULT true,
            created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            deleted_at TIMESTAMP WITH TIME ZONE NULL
        );
    END IF;

    -- Create reviews table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'reviews') THEN
        CREATE TABLE app.reviews (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            establishment_id UUID REFERENCES app.establishments(id) ON DELETE CASCADE,
            platform VARCHAR(50) NOT NULL,
            platform_review_id VARCHAR(255),
            reviewer_name VARCHAR(255) NOT NULL,
            reviewer_email VARCHAR(255),
            reviewer_avatar_url TEXT,
            rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
            content TEXT NOT NULL,
            business_response TEXT,
            response_created_at TIMESTAMP WITH TIME ZONE,
            is_verified BOOLEAN NOT NULL DEFAULT false,
            is_public BOOLEAN NOT NULL DEFAULT true,
            sentiment VARCHAR(20),
            language VARCHAR(10) DEFAULT 'en',
            created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            deleted_at TIMESTAMP WITH TIME ZONE NULL
        );
    END IF;

    -- Create review_responses table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'review_responses') THEN
        CREATE TABLE app.review_responses (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            review_id UUID REFERENCES app.reviews(id) ON DELETE CASCADE,
            response_text TEXT NOT NULL,
            is_ai_generated BOOLEAN NOT NULL DEFAULT false,
            ai_model VARCHAR(100),
            sentiment_score DECIMAL(3, 2),
            confidence_score DECIMAL(3, 2),
            created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            deleted_at TIMESTAMP WITH TIME ZONE NULL
        );
    END IF;

    -- Create review_analytics table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'review_analytics') THEN
        CREATE TABLE app.review_analytics (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            establishment_id UUID REFERENCES app.establishments(id) ON DELETE CASCADE,
            date DATE NOT NULL,
            platform VARCHAR(50) NOT NULL,
            total_reviews INTEGER NOT NULL DEFAULT 0,
            average_rating DECIMAL(3, 2) NOT NULL DEFAULT 0,
            positive_reviews INTEGER NOT NULL DEFAULT 0,
            negative_reviews INTEGER NOT NULL DEFAULT 0,
            neutral_reviews INTEGER NOT NULL DEFAULT 0,
            answered_reviews INTEGER NOT NULL DEFAULT 0,
            unanswered_reviews INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            UNIQUE(establishment_id, date, platform)
        );
    END IF;
END $$;

-- Create indexes (only if they don't exist)
CREATE INDEX IF NOT EXISTS idx_establishments_user_id ON app.establishments(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_establishments_google_place_id ON app.establishments(google_place_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_establishments_active ON app.establishments(is_active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_reviews_establishment_id ON app.reviews(establishment_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON app.reviews(rating) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON app.reviews(created_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_business_response ON app.reviews(business_response) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON app.reviews(sentiment) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_review_responses_review_id ON app.review_responses(review_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_review_responses_ai_generated ON app.review_responses(is_ai_generated) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_review_analytics_establishment_date ON app.review_analytics(establishment_id, date);
CREATE INDEX IF NOT EXISTS idx_review_analytics_platform ON app.review_analytics(platform);

-- Simple sentiment calculation function (without complex file operations)
CREATE OR REPLACE FUNCTION app.calculate_review_sentiment(content TEXT)
RETURNS VARCHAR(20) AS $$
DECLARE
    content_lower TEXT;
    positive_count INTEGER := 0;
    negative_count INTEGER := 0;
BEGIN
    content_lower := LOWER(content);
    
    -- Count positive words
    positive_count := (
        (CASE WHEN content_lower LIKE '%excellent%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%amazing%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%great%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%wonderful%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%fantastic%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%outstanding%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%perfect%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%love%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%best%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%awesome%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%brilliant%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%superb%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%exceptional%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%incredible%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%fabulous%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%marvelous%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%terrific%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%magnificent%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%splendid%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%delightful%' THEN 1 ELSE 0 END)
    );
    
    -- Count negative words
    negative_count := (
        (CASE WHEN content_lower LIKE '%terrible%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%awful%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%horrible%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%disgusting%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%hate%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%worst%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%disappointing%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%bad%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%poor%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%pathetic%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%useless%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%waste%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%disgusted%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%frustrated%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%angry%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%annoyed%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%displeased%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%unsatisfied%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%disappointed%' THEN 1 ELSE 0 END) +
        (CASE WHEN content_lower LIKE '%furious%' THEN 1 ELSE 0 END)
    );
    
    -- Determine sentiment
    IF positive_count > negative_count THEN
        RETURN 'positive';
    ELSIF negative_count > positive_count THEN
        RETURN 'negative';
    ELSE
        RETURN 'neutral';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Simple analytics update function
CREATE OR REPLACE FUNCTION app.update_review_analytics(est_id UUID, review_date DATE)
RETURNS VOID AS $$
BEGIN
    -- Update analytics for each platform
    INSERT INTO app.review_analytics (
        establishment_id, date, platform,
        total_reviews, average_rating,
        positive_reviews, negative_reviews, neutral_reviews,
        answered_reviews, unanswered_reviews
    )
    SELECT 
        est_id,
        review_date,
        platform,
        COUNT(*),
        AVG(rating),
        COUNT(*) FILTER (WHERE rating >= 4),
        COUNT(*) FILTER (WHERE rating <= 2),
        COUNT(*) FILTER (WHERE rating = 3),
        COUNT(*) FILTER (WHERE business_response IS NOT NULL),
        COUNT(*) FILTER (WHERE business_response IS NULL)
    FROM app.reviews
    WHERE establishment_id = est_id 
    AND DATE(created_at) = review_date
    AND deleted_at IS NULL
    GROUP BY platform
    ON CONFLICT (establishment_id, date, platform)
    DO UPDATE SET
        total_reviews = EXCLUDED.total_reviews,
        average_rating = EXCLUDED.average_rating,
        positive_reviews = EXCLUDED.positive_reviews,
        negative_reviews = EXCLUDED.negative_reviews,
        neutral_reviews = EXCLUDED.neutral_reviews,
        answered_reviews = EXCLUDED.answered_reviews,
        unanswered_reviews = EXCLUDED.unanswered_reviews,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Create trigger functions (simplified)
CREATE OR REPLACE FUNCTION app.trigger_calculate_sentiment()
RETURNS TRIGGER AS $$
BEGIN
    NEW.sentiment := app.calculate_review_sentiment(NEW.content);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION app.trigger_update_analytics()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM app.update_review_analytics(NEW.establishment_id, DATE(NEW.created_at));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers (only if they don't exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_reviews_sentiment') THEN
        CREATE TRIGGER trigger_reviews_sentiment
            BEFORE INSERT OR UPDATE OF content ON app.reviews
            FOR EACH ROW
            EXECUTE FUNCTION app.trigger_calculate_sentiment();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_reviews_analytics') THEN
        CREATE TRIGGER trigger_reviews_analytics
            AFTER INSERT OR UPDATE ON app.reviews
            FOR EACH ROW
            EXECUTE FUNCTION app.trigger_update_analytics();
    END IF;
END $$;

-- Insert sample data only if tables are empty
DO $$
BEGIN
    -- Insert sample establishment if none exists
    IF NOT EXISTS (SELECT 1 FROM app.establishments WHERE name = 'SOMAHAR AGRO FOODS PVT LTD') THEN
        INSERT INTO app.establishments (id, user_id, name, address, phone, website, is_active)
        VALUES 
            (gen_random_uuid(), (SELECT id FROM app.users LIMIT 1), 'SOMAHAR AGRO FOODS PVT LTD', 'A-65, GIRIRAJ RESIDENCY, opp. M.M.VOHRA MAHINDRA SHOW ROOM, Soma Talav, Vadodara, Gujarat 390025, India', '+91-9876543210', 'https://somahar.com', true);
    END IF;

    -- Insert sample reviews if none exist
    IF NOT EXISTS (SELECT 1 FROM app.reviews WHERE reviewer_name = 'Sarah Johnson') THEN
        INSERT INTO app.reviews (establishment_id, platform, reviewer_name, rating, content, created_at)
        SELECT 
            e.id,
            'google',
            'Sarah Johnson',
            5,
            'Excellent service! The team was very professional and exceeded my expectations.',
            NOW() - INTERVAL '2 days'
        FROM app.establishments e
        WHERE e.name = 'SOMAHAR AGRO FOODS PVT LTD';

        INSERT INTO app.reviews (establishment_id, platform, reviewer_name, rating, content, created_at)
        SELECT 
            e.id,
            'google',
            'Mike Chen',
            2,
            'The delivery was delayed and the product quality was below average.',
            NOW() - INTERVAL '3 days'
        FROM app.establishments e
        WHERE e.name = 'SOMAHAR AGRO FOODS PVT LTD';

        INSERT INTO app.reviews (establishment_id, platform, reviewer_name, rating, content, created_at)
        SELECT 
            e.id,
            'google',
            'Lisa Davis',
            5,
            'Outstanding customer support and quick resolution of my issues.',
            NOW() - INTERVAL '5 days'
        FROM app.establishments e
        WHERE e.name = 'SOMAHAR AGRO FOODS PVT LTD';
    END IF;
END $$;

-- Grant permissions to biz365_user
GRANT SELECT, INSERT, UPDATE, DELETE ON app.establishments TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.reviews TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.review_responses TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.review_analytics TO biz365_user;

GRANT EXECUTE ON FUNCTION app.calculate_review_sentiment TO biz365_user;
GRANT EXECUTE ON FUNCTION app.update_review_analytics TO biz365_user;
