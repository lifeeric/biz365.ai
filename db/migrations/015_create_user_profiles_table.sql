-- Migration: Create User Profiles Table
-- This migration creates a dedicated user_profiles table for extended profile information
-- File: backend/db/migrations/015_create_user_profiles_table.sql

-- Create user_profiles table for extended profile information
CREATE TABLE IF NOT EXISTS app.user_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES app.organizations(id) ON DELETE SET NULL,
    
    -- Personal Information
    phone TEXT,
    bio TEXT,
    banner_url TEXT,
    location TEXT,
    timezone TEXT DEFAULT 'America/New_York',
    availability TEXT DEFAULT 'available' CHECK (availability IN ('available', 'busy', 'away', 'offline')),
    
    -- Professional Information
    job_title TEXT,
    company TEXT,
    industry TEXT,
    experience_years INTEGER,
    skills JSONB DEFAULT '[]',
    
    -- Social & Interests
    interests JSONB DEFAULT '[]',
    social_media JSONB DEFAULT '{}',
    
    -- Profile Settings
    profile_visibility TEXT DEFAULT 'public' CHECK (profile_visibility IN ('public', 'private', 'organization')),
    email_notifications BOOLEAN DEFAULT true,
    sms_notifications BOOLEAN DEFAULT false,
    marketing_emails BOOLEAN DEFAULT false,
    
    -- Additional Metadata
    metadata JSONB DEFAULT '{}',
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    -- Constraints
    UNIQUE(user_id, organization_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON app.user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_organization_id ON app.user_profiles(organization_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_phone ON app.user_profiles(phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_profiles_location ON app.user_profiles(location) WHERE location IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_profiles_availability ON app.user_profiles(availability);
CREATE INDEX IF NOT EXISTS idx_user_profiles_visibility ON app.user_profiles(profile_visibility);

-- GIN indexes for JSONB fields
CREATE INDEX IF NOT EXISTS idx_user_profiles_skills_gin ON app.user_profiles USING GIN (skills);
CREATE INDEX IF NOT EXISTS idx_user_profiles_interests_gin ON app.user_profiles USING GIN (interests);
CREATE INDEX IF NOT EXISTS idx_user_profiles_social_media_gin ON app.user_profiles USING GIN (social_media);
CREATE INDEX IF NOT EXISTS idx_user_profiles_metadata_gin ON app.user_profiles USING GIN (metadata);

-- Add trigger for updated_at
CREATE TRIGGER trg_user_profiles_touch 
    BEFORE UPDATE ON app.user_profiles
    FOR EACH ROW 
    EXECUTE PROCEDURE app.touch_updated_at();

-- Add comments for documentation
COMMENT ON TABLE app.user_profiles IS 'Extended user profile information and settings';
COMMENT ON COLUMN app.user_profiles.user_id IS 'Reference to the user';
COMMENT ON COLUMN app.user_profiles.organization_id IS 'Organization the profile belongs to';
COMMENT ON COLUMN app.user_profiles.phone IS 'User phone number';
COMMENT ON COLUMN app.user_profiles.bio IS 'User biography/description';
COMMENT ON COLUMN app.user_profiles.banner_url IS 'URL to user banner/cover image';
COMMENT ON COLUMN app.user_profiles.location IS 'User location/address';
COMMENT ON COLUMN app.user_profiles.timezone IS 'User timezone';
COMMENT ON COLUMN app.user_profiles.availability IS 'User availability status';
COMMENT ON COLUMN app.user_profiles.job_title IS 'User job title';
COMMENT ON COLUMN app.user_profiles.company IS 'User company';
COMMENT ON COLUMN app.user_profiles.industry IS 'User industry';
COMMENT ON COLUMN app.user_profiles.experience_years IS 'Years of experience';
COMMENT ON COLUMN app.user_profiles.skills IS 'Array of user skills as JSON';
COMMENT ON COLUMN app.user_profiles.interests IS 'Array of user interests as JSON';
COMMENT ON COLUMN app.user_profiles.social_media IS 'Social media links as JSON object';
COMMENT ON COLUMN app.user_profiles.profile_visibility IS 'Profile visibility setting';
COMMENT ON COLUMN app.user_profiles.email_notifications IS 'Email notification preference';
COMMENT ON COLUMN app.user_profiles.sms_notifications IS 'SMS notification preference';
COMMENT ON COLUMN app.user_profiles.marketing_emails IS 'Marketing email preference';
COMMENT ON COLUMN app.user_profiles.metadata IS 'Additional profile metadata';

-- Create a function to get or create user profile
CREATE OR REPLACE FUNCTION app.get_or_create_user_profile(
    p_user_id UUID,
    p_organization_id UUID DEFAULT NULL
) RETURNS app.user_profiles AS $$
DECLARE
    profile app.user_profiles;
BEGIN
    -- Try to get existing profile
    SELECT * INTO profile 
    FROM app.user_profiles 
    WHERE user_id = p_user_id 
    AND (p_organization_id IS NULL OR organization_id = p_organization_id)
    AND deleted_at IS NULL
    LIMIT 1;
    
    -- If no profile exists, create one
    IF NOT FOUND THEN
        INSERT INTO app.user_profiles (user_id, organization_id)
        VALUES (p_user_id, p_organization_id)
        RETURNING * INTO profile;
    END IF;
    
    RETURN profile;
END;
$$ LANGUAGE plpgsql;

-- Create a function to update user profile
CREATE OR REPLACE FUNCTION app.update_user_profile(
    p_user_id UUID,
    p_organization_id UUID DEFAULT NULL,
    p_profile_data JSONB DEFAULT '{}'
) RETURNS app.user_profiles AS $$
DECLARE
    profile app.user_profiles;
BEGIN
    -- Get or create profile
    SELECT * INTO profile FROM app.get_or_create_user_profile(p_user_id, p_organization_id);
    
    -- Update profile with provided data
    UPDATE app.user_profiles SET
        phone = COALESCE((p_profile_data->>'phone')::TEXT, phone),
        bio = COALESCE((p_profile_data->>'bio')::TEXT, bio),
        banner_url = COALESCE((p_profile_data->>'banner_url')::TEXT, banner_url),
        location = COALESCE((p_profile_data->>'location')::TEXT, location),
        timezone = COALESCE((p_profile_data->>'timezone')::TEXT, timezone),
        availability = COALESCE((p_profile_data->>'availability')::TEXT, availability),
        job_title = COALESCE((p_profile_data->>'job_title')::TEXT, job_title),
        company = COALESCE((p_profile_data->>'company')::TEXT, company),
        industry = COALESCE((p_profile_data->>'industry')::TEXT, industry),
        experience_years = COALESCE((p_profile_data->>'experience_years')::INTEGER, experience_years),
        skills = COALESCE((p_profile_data->>'skills')::JSONB, skills),
        interests = COALESCE((p_profile_data->>'interests')::JSONB, interests),
        social_media = COALESCE((p_profile_data->>'social_media')::JSONB, social_media),
        profile_visibility = COALESCE((p_profile_data->>'profile_visibility')::TEXT, profile_visibility),
        email_notifications = COALESCE((p_profile_data->>'email_notifications')::BOOLEAN, email_notifications),
        sms_notifications = COALESCE((p_profile_data->>'sms_notifications')::BOOLEAN, sms_notifications),
        marketing_emails = COALESCE((p_profile_data->>'marketing_emails')::BOOLEAN, marketing_emails),
        metadata = COALESCE((p_profile_data->>'metadata')::JSONB, metadata),
        updated_at = NOW()
    WHERE id = profile.id
    RETURNING * INTO profile;
    
    RETURN profile;
END;
$$ LANGUAGE plpgsql;
