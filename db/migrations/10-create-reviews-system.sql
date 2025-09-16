-- Reviews System Tables
-- Handles customer reviews and business responses

-- Establishments table (businesses/locations)
CREATE TABLE IF NOT EXISTS app.establishments (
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

-- Reviews table
CREATE TABLE IF NOT EXISTS app.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id UUID REFERENCES app.establishments(id) ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL, -- 'google', 'facebook', 'yelp', 'tripadvisor'
    platform_review_id VARCHAR(255), -- External platform review ID
    reviewer_name VARCHAR(255) NOT NULL,
    reviewer_email VARCHAR(255),
    reviewer_avatar_url TEXT,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    content TEXT NOT NULL,
    business_response TEXT,
    response_created_at TIMESTAMP WITH TIME ZONE,
    is_verified BOOLEAN NOT NULL DEFAULT false,
    is_public BOOLEAN NOT NULL DEFAULT true,
    sentiment VARCHAR(20), -- 'positive', 'negative', 'neutral'
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

-- Review responses table (for AI-generated responses)
CREATE TABLE IF NOT EXISTS app.review_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id UUID REFERENCES app.reviews(id) ON DELETE CASCADE,
    response_text TEXT NOT NULL,
    is_ai_generated BOOLEAN NOT NULL DEFAULT false,
    ai_model VARCHAR(100), -- 'gpt-4', 'claude', etc.
    sentiment_score DECIMAL(3, 2), -- -1.0 to 1.0
    confidence_score DECIMAL(3, 2), -- 0.0 to 1.0
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

-- Review analytics table (for tracking metrics)
CREATE TABLE IF NOT EXISTS app.review_analytics (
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

-- Create indexes for performance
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

-- Create function to calculate review sentiment
CREATE OR REPLACE FUNCTION app.calculate_review_sentiment(content TEXT)
RETURNS VARCHAR(20) AS $$
DECLARE
    positive_words TEXT[] := ARRAY['excellent', 'amazing', 'great', 'wonderful', 'fantastic', 'outstanding', 'perfect', 'love', 'best', 'awesome', 'brilliant', 'superb', 'exceptional', 'incredible', 'fabulous', 'marvelous', 'terrific', 'magnificent', 'splendid', 'delightful'];
    negative_words TEXT[] := ARRAY['terrible', 'awful', 'horrible', 'disgusting', 'hate', 'worst', 'disappointing', 'bad', 'poor', 'pathetic', 'useless', 'waste', 'disgusted', 'frustrated', 'angry', 'annoyed', 'displeased', 'unsatisfied', 'disappointed', 'furious'];
    content_lower TEXT;
    positive_count INTEGER := 0;
    negative_count INTEGER := 0;
    word TEXT;
BEGIN
    content_lower := LOWER(content);
    
    -- Count positive words
    FOREACH word IN ARRAY positive_words
    LOOP
        IF content_lower LIKE '%' || word || '%' THEN
            positive_count := positive_count + 1;
        END IF;
    END LOOP;
    
    -- Count negative words
    FOREACH word IN ARRAY negative_words
    LOOP
        IF content_lower LIKE '%' || word || '%' THEN
            negative_count := negative_count + 1;
        END IF;
    END LOOP;
    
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

-- Create function to update review analytics
CREATE OR REPLACE FUNCTION app.update_review_analytics(est_id UUID, review_date DATE)
RETURNS VOID AS $$
DECLARE
    platform_name VARCHAR(50);
    platform_cursor CURSOR FOR 
        SELECT DISTINCT platform FROM app.reviews 
        WHERE establishment_id = est_id 
        AND DATE(created_at) = review_date 
        AND deleted_at IS NULL;
BEGIN
    -- Update analytics for each platform
    FOR platform_name IN platform_cursor
    LOOP
        INSERT INTO app.review_analytics (
            establishment_id, date, platform,
            total_reviews, average_rating,
            positive_reviews, negative_reviews, neutral_reviews,
            answered_reviews, unanswered_reviews
        )
        SELECT 
            est_id,
            review_date,
            platform_name,
            COUNT(*),
            AVG(rating),
            COUNT(*) FILTER (WHERE rating >= 4),
            COUNT(*) FILTER (WHERE rating <= 2),
            COUNT(*) FILTER (WHERE rating = 3),
            COUNT(*) FILTER (WHERE business_response IS NOT NULL),
            COUNT(*) FILTER (WHERE business_response IS NULL)
        FROM app.reviews
        WHERE establishment_id = est_id 
        AND platform = platform_name
        AND DATE(created_at) = review_date
        AND deleted_at IS NULL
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
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically calculate sentiment
CREATE OR REPLACE FUNCTION app.trigger_calculate_sentiment()
RETURNS TRIGGER AS $$
BEGIN
    NEW.sentiment := app.calculate_review_sentiment(NEW.content);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_reviews_sentiment
    BEFORE INSERT OR UPDATE OF content ON app.reviews
    FOR EACH ROW
    EXECUTE FUNCTION app.trigger_calculate_sentiment();

-- Create trigger to update analytics when review is created/updated
CREATE OR REPLACE FUNCTION app.trigger_update_analytics()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM app.update_review_analytics(NEW.establishment_id, DATE(NEW.created_at));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_reviews_analytics
    AFTER INSERT OR UPDATE ON app.reviews
    FOR EACH ROW
    EXECUTE FUNCTION app.trigger_update_analytics();

-- Insert sample data for testing
INSERT INTO app.establishments (id, user_id, name, address, phone, website, is_active)
VALUES 
    (gen_random_uuid(), (SELECT id FROM app.users LIMIT 1), 'SOMAHAR AGRO FOODS PVT LTD', 'A-65, GIRIRAJ RESIDENCY, opp. M.M.VOHRA MAHINDRA SHOW ROOM, Soma Talav, Vadodara, Gujarat 390025, India', '+91-9876543210', 'https://somahar.com', true)
ON CONFLICT DO NOTHING;

-- Insert sample reviews
INSERT INTO app.reviews (establishment_id, platform, reviewer_name, rating, content, created_at)
SELECT 
    e.id,
    'google',
    'Sarah Johnson',
    5,
    'Excellent service! The team was very professional and exceeded my expectations.',
    NOW() - INTERVAL '2 days'
FROM app.establishments e
WHERE e.name = 'SOMAHAR AGRO FOODS PVT LTD'
ON CONFLICT DO NOTHING;

INSERT INTO app.reviews (establishment_id, platform, reviewer_name, rating, content, created_at)
SELECT 
    e.id,
    'google',
    'Mike Chen',
    2,
    'The delivery was delayed and the product quality was below average.',
    NOW() - INTERVAL '3 days'
FROM app.establishments e
WHERE e.name = 'SOMAHAR AGRO FOODS PVT LTD'
ON CONFLICT DO NOTHING;

INSERT INTO app.reviews (establishment_id, platform, reviewer_name, rating, content, created_at)
SELECT 
    e.id,
    'google',
    'Lisa Davis',
    5,
    'Outstanding customer support and quick resolution of my issues.',
    NOW() - INTERVAL '5 days'
FROM app.establishments e
WHERE e.name = 'SOMAHAR AGRO FOODS PVT LTD'
ON CONFLICT DO NOTHING;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON app.establishments TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.reviews TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.review_responses TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.review_analytics TO app_user;

GRANT EXECUTE ON FUNCTION app.calculate_review_sentiment TO app_user;
GRANT EXECUTE ON FUNCTION app.update_review_analytics TO app_user;
