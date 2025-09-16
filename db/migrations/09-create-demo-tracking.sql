-- Demo Tracking Table
-- Tracks demo periods for users and organizations

CREATE TABLE IF NOT EXISTS app.demo_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES app.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES app.organizations(id) ON DELETE CASCADE,
    demo_start_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    demo_duration_days INTEGER NOT NULL DEFAULT 14,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_demo_tracking_user_id ON app.demo_tracking(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_demo_tracking_org_id ON app.demo_tracking(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_demo_tracking_active ON app.demo_tracking(is_active) WHERE deleted_at IS NULL;

-- Create function to check if demo is expired
CREATE OR REPLACE FUNCTION app.is_demo_expired(demo_start_date TIMESTAMP WITH TIME ZONE, duration_days INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (NOW() - demo_start_date) > INTERVAL '1 day' * duration_days;
END;
$$ LANGUAGE plpgsql;

-- Create function to get remaining demo days
CREATE OR REPLACE FUNCTION app.get_remaining_demo_days(demo_start_date TIMESTAMP WITH TIME ZONE, duration_days INTEGER)
RETURNS INTEGER AS $$
DECLARE
    days_passed INTEGER;
    remaining_days INTEGER;
BEGIN
    days_passed := EXTRACT(DAY FROM (NOW() - demo_start_date));
    remaining_days := duration_days - days_passed;
    RETURN GREATEST(0, remaining_days);
END;
$$ LANGUAGE plpgsql;

-- Create function to initialize demo for user
CREATE OR REPLACE FUNCTION app.initialize_demo_for_user(user_email TEXT, org_id UUID DEFAULT NULL)
RETURNS app.demo_tracking AS $$
DECLARE
    user_record app.users%ROWTYPE;
    demo_record app.demo_tracking%ROWTYPE;
BEGIN
    -- Get user by email
    SELECT * INTO user_record FROM app.users WHERE email = user_email AND deleted_at IS NULL;
    
    IF user_record IS NULL THEN
        RAISE EXCEPTION 'User not found: %', user_email;
    END IF;
    
    -- Check if demo already exists
    SELECT * INTO demo_record FROM app.demo_tracking 
    WHERE user_id = user_record.id AND deleted_at IS NULL;
    
    IF demo_record IS NOT NULL THEN
        RETURN demo_record;
    END IF;
    
    -- Create new demo record
    INSERT INTO app.demo_tracking (user_id, organization_id, demo_start_date, demo_duration_days)
    VALUES (user_record.id, COALESCE(org_id, user_record.organization_id), NOW(), 14)
    RETURNING * INTO demo_record;
    
    RETURN demo_record;
END;
$$ LANGUAGE plpgsql;

-- Create function to get demo status
CREATE OR REPLACE FUNCTION app.get_demo_status(user_email TEXT)
RETURNS JSON AS $$
DECLARE
    demo_record app.demo_tracking%ROWTYPE;
    user_record app.users%ROWTYPE;
    result JSON;
BEGIN
    -- Get user by email
    SELECT * INTO user_record FROM app.users WHERE email = user_email AND deleted_at IS NULL;
    
    IF user_record IS NULL THEN
        RETURN json_build_object(
            'error', 'User not found',
            'isExpired', true,
            'remainingDays', 0
        );
    END IF;
    
    -- Get demo record
    SELECT * INTO demo_record FROM app.demo_tracking 
    WHERE user_id = user_record.id AND deleted_at IS NULL
    ORDER BY created_at DESC LIMIT 1;
    
    IF demo_record IS NULL THEN
        -- Initialize demo if not exists
        SELECT * INTO demo_record FROM app.initialize_demo_for_user(user_email);
    END IF;
    
    -- Build result
    result := json_build_object(
        'isExpired', app.is_demo_expired(demo_record.demo_start_date, demo_record.demo_duration_days),
        'remainingDays', app.get_remaining_demo_days(demo_record.demo_start_date, demo_record.demo_duration_days),
        'startDate', demo_record.demo_start_date,
        'durationDays', demo_record.demo_duration_days,
        'isActive', demo_record.is_active
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE ON app.demo_tracking TO app_user;
GRANT EXECUTE ON FUNCTION app.is_demo_expired TO app_user;
GRANT EXECUTE ON FUNCTION app.get_remaining_demo_days TO app_user;
GRANT EXECUTE ON FUNCTION app.initialize_demo_for_user TO app_user;
GRANT EXECUTE ON FUNCTION app.get_demo_status TO app_user;
