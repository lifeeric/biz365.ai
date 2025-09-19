-- Migration: Add Profile Page Fields
-- This migration adds all missing fields required for the Profile page functionality
-- File: backend/db/migrations/014_add_profile_fields.sql

-- Add missing columns to users table for Profile page functionality
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS banner_url text;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'America/New_York';
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS availability text DEFAULT 'available' CHECK (availability IN ('available', 'busy', 'away', 'offline'));
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS interests jsonb DEFAULT '[]';
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS social_media jsonb DEFAULT '{}';
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS role text DEFAULT 'user';
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES app.organizations(id) ON DELETE SET NULL;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_organization ON app.users(organization_id);
CREATE INDEX IF NOT EXISTS idx_users_phone ON app.users(phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_role ON app.users(role);
CREATE INDEX IF NOT EXISTS idx_users_availability ON app.users(availability);

-- Add GIN indexes for JSONB fields for better query performance
CREATE INDEX IF NOT EXISTS idx_users_interests_gin ON app.users USING GIN (interests);
CREATE INDEX IF NOT EXISTS idx_users_social_media_gin ON app.users USING GIN (social_media);

-- Add trigger for updated_at (if not already exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'trg_users_profile_touch'
    ) THEN
        CREATE TRIGGER trg_users_profile_touch 
            BEFORE UPDATE ON app.users
            FOR EACH ROW 
            EXECUTE PROCEDURE app.touch_updated_at();
    END IF;
END $$;

-- Add comments for documentation
COMMENT ON COLUMN app.users.phone IS 'User phone number for contact';
COMMENT ON COLUMN app.users.bio IS 'User biography/description';
COMMENT ON COLUMN app.users.banner_url IS 'URL to user banner/cover image';
COMMENT ON COLUMN app.users.location IS 'User location/address';
COMMENT ON COLUMN app.users.timezone IS 'User timezone for scheduling';
COMMENT ON COLUMN app.users.availability IS 'User availability status';
COMMENT ON COLUMN app.users.interests IS 'Array of user interests as JSON';
COMMENT ON COLUMN app.users.social_media IS 'Social media links as JSON object';
COMMENT ON COLUMN app.users.role IS 'User role within the system';
COMMENT ON COLUMN app.users.organization_id IS 'Organization the user belongs to';

-- Update existing users with default values if needed
UPDATE app.users 
SET 
    timezone = COALESCE(timezone, 'America/New_York'),
    availability = COALESCE(availability, 'available'),
    interests = COALESCE(interests, '[]'),
    social_media = COALESCE(social_media, '{}'),
    role = COALESCE(role, 'user')
WHERE 
    timezone IS NULL 
    OR availability IS NULL 
    OR interests IS NULL 
    OR social_media IS NULL 
    OR role IS NULL;
