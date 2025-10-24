-- Create businesses table for multi-business management
CREATE TABLE IF NOT EXISTS app.businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    phone VARCHAR(50),
    email VARCHAR(255),
    website VARCHAR(500),
    google_place_id VARCHAR(255),
    google_business_profile_id VARCHAR(255),
    yelp_business_id VARCHAR(255),
    facebook_page_id VARCHAR(255),
    industry VARCHAR(100),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_businesses_organization_id ON app.businesses(organization_id);
CREATE INDEX IF NOT EXISTS idx_businesses_status ON app.businesses(status);
CREATE INDEX IF NOT EXISTS idx_businesses_google_place_id ON app.businesses(google_place_id);
CREATE INDEX IF NOT EXISTS idx_businesses_google_business_profile_id ON app.businesses(google_business_profile_id);

-- Create reviews table for storing review data
CREATE TABLE IF NOT EXISTS app.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform VARCHAR(50) NOT NULL CHECK (platform IN ('google', 'yelp', 'facebook', 'tripadvisor', 'other')),
    platform_review_id VARCHAR(255),
    reviewer_name VARCHAR(255),
    reviewer_photo_url TEXT,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    review_date TIMESTAMP WITH TIME ZONE,
    response_text TEXT,
    response_date TIMESTAMP WITH TIME ZONE,
    sentiment VARCHAR(20) CHECK (sentiment IN ('positive', 'neutral', 'negative')),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'reviews' AND column_name = 'business_id'
    ) THEN
        ALTER TABLE app.reviews ADD COLUMN business_id UUID;
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'reviews' AND column_name = 'establishment_id'
    ) THEN
        UPDATE app.reviews SET business_id = establishment_id WHERE business_id IS NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints tc
        JOIN information_schema.constraint_column_usage ccu
          ON tc.constraint_name = ccu.constraint_name AND tc.constraint_schema = ccu.constraint_schema
        WHERE tc.table_schema = 'app'
          AND tc.table_name = 'reviews'
          AND tc.constraint_type = 'FOREIGN KEY'
          AND ccu.column_name = 'business_id'
    ) THEN
        ALTER TABLE app.reviews
            ADD CONSTRAINT reviews_business_id_fkey
            FOREIGN KEY (business_id) REFERENCES app.businesses(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Create indexes for reviews
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'reviews' AND column_name = 'business_id'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_reviews_business_id ON app.reviews(business_id);
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON app.reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON app.reviews(sentiment);
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'reviews' AND column_name = 'review_date'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_reviews_review_date ON app.reviews(review_date);
    END IF;
END $$;

-- Create business_platform_connections table for tracking platform integrations
CREATE TABLE IF NOT EXISTS app.business_platform_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES app.businesses(id) ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL CHECK (platform IN ('google', 'yelp', 'facebook', 'tripadvisor')),
    platform_business_id VARCHAR(255) NOT NULL,
    access_token TEXT,
    refresh_token TEXT,
    token_expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(business_id, platform)
);

-- Create indexes for platform connections
CREATE INDEX IF NOT EXISTS idx_business_platform_connections_business_id ON app.business_platform_connections(business_id);
CREATE INDEX IF NOT EXISTS idx_business_platform_connections_platform ON app.business_platform_connections(platform);
CREATE INDEX IF NOT EXISTS idx_business_platform_connections_is_active ON app.business_platform_connections(is_active);

-- Enable RLS on all tables
ALTER TABLE app.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.business_platform_connections ENABLE ROW LEVEL SECURITY;

-- Ensure helper function exists for row-level security policies
CREATE OR REPLACE FUNCTION app.get_organization_id_from_jwt()
RETURNS UUID
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    claims_json json;
    organization_id_text text;
BEGIN
    BEGIN
        claims_json := current_setting('request.jwt.claims', true)::json;
    EXCEPTION
        WHEN OTHERS THEN
            RETURN NULL;
    END;

    IF claims_json IS NULL THEN
        RETURN NULL;
    END IF;

    organization_id_text := claims_json->>'organization_id';

    IF organization_id_text IS NULL OR organization_id_text = '' THEN
        RETURN NULL;
    END IF;

    BEGIN
        RETURN organization_id_text::uuid;
    EXCEPTION
        WHEN OTHERS THEN
            RETURN NULL;
    END;
END;
$$;

-- Create RLS policies for businesses
DROP POLICY IF EXISTS businesses_org_policy ON app.businesses;
CREATE POLICY businesses_org_policy
    ON app.businesses
    USING (organization_id = app.get_organization_id_from_jwt());

-- Create RLS policies for reviews
DROP POLICY IF EXISTS reviews_org_policy ON app.reviews;
CREATE POLICY reviews_org_policy
    ON app.reviews
    USING (business_id IS NOT NULL AND business_id IN (
        SELECT id FROM app.businesses 
        WHERE organization_id = app.get_organization_id_from_jwt()
    ));

-- Create RLS policies for business_platform_connections
DROP POLICY IF EXISTS business_platform_connections_org_policy ON app.business_platform_connections;
CREATE POLICY business_platform_connections_org_policy
    ON app.business_platform_connections
    USING (business_id IN (
        SELECT id FROM app.businesses 
        WHERE organization_id = app.get_organization_id_from_jwt()
    ));

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION app.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Ensure triggers can be recreated without conflicts
DROP TRIGGER IF EXISTS update_businesses_updated_at ON app.businesses;
DROP TRIGGER IF EXISTS update_reviews_updated_at ON app.reviews;
DROP TRIGGER IF EXISTS update_business_platform_connections_updated_at ON app.business_platform_connections;

-- Create triggers for updated_at
CREATE TRIGGER update_businesses_updated_at 
    BEFORE UPDATE ON app.businesses 
    FOR EACH ROW EXECUTE FUNCTION app.update_updated_at_column();

CREATE TRIGGER update_reviews_updated_at 
    BEFORE UPDATE ON app.reviews 
    FOR EACH ROW EXECUTE FUNCTION app.update_updated_at_column();

CREATE TRIGGER update_business_platform_connections_updated_at 
    BEFORE UPDATE ON app.business_platform_connections 
    FOR EACH ROW EXECUTE FUNCTION app.update_updated_at_column();

-- Create function to get business reputation summary
CREATE OR REPLACE FUNCTION app.get_business_reputation_summary(business_uuid UUID)
RETURNS TABLE (
    total_reviews BIGINT,
    average_rating NUMERIC,
    positive_reviews BIGINT,
    neutral_reviews BIGINT,
    negative_reviews BIGINT,
    recent_reviews BIGINT,
    platform_breakdown JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_reviews,
        ROUND(AVG(r.rating), 1) as average_rating,
        COUNT(*) FILTER (WHERE r.sentiment = 'positive') as positive_reviews,
        COUNT(*) FILTER (WHERE r.sentiment = 'neutral') as neutral_reviews,
        COUNT(*) FILTER (WHERE r.sentiment = 'negative') as negative_reviews,
        COUNT(*) FILTER (WHERE r.review_date >= NOW() - INTERVAL '30 days') as recent_reviews,
        jsonb_object_agg(
            r.platform, 
            jsonb_build_object(
                'count', platform_counts.count,
                'average_rating', platform_counts.avg_rating
            )
        ) as platform_breakdown
    FROM app.reviews r
    LEFT JOIN (
        SELECT 
            platform,
            COUNT(*) as count,
            ROUND(AVG(rating), 1) as avg_rating
        FROM app.reviews 
        WHERE business_id = business_uuid
        GROUP BY platform
    ) platform_counts ON r.platform = platform_counts.platform
    WHERE r.business_id = business_uuid
    GROUP BY r.business_id;
END;
$$ LANGUAGE plpgsql;
