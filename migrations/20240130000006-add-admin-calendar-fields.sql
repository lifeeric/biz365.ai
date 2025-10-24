-- Migration: Add Admin Calendar Fields to Campaign Events
-- Description: Add title and bannerImage fields for admin calendar event management
-- Date: 2024-01-30
-- Version: 6

SET search_path TO app, public;

-- Add title field for event/campaign titles
ALTER TABLE campaign_events 
ADD COLUMN IF NOT EXISTS title VARCHAR(255);

-- Add bannerImage field for event banner images (JSONB for flexibility)
ALTER TABLE campaign_events 
ADD COLUMN IF NOT EXISTS banner_image JSONB;

-- Add index on title for faster searches
CREATE INDEX IF NOT EXISTS idx_campaign_events_title ON campaign_events(title);

-- Add index on banner_image for faster queries
CREATE INDEX IF NOT EXISTS idx_campaign_events_banner_image ON campaign_events USING GIN(banner_image);

-- Update existing events to have title = name if title is null
UPDATE campaign_events 
SET title = COALESCE(event_name, title)
WHERE title IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN campaign_events.title IS 'Event/Campaign title for admin calendar display';
COMMENT ON COLUMN campaign_events.banner_image IS 'Banner image data including URL, name, size, type, and attribution';

-- Verify the changes
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'campaign_events' 
AND column_name IN ('title', 'banner_image')
ORDER BY column_name;
