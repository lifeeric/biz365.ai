-- Migration: Add missing indexes for performance optimization
-- Description: Add indexes for multi-tenant queries and business-specific lookups

-- Add index for nfc_tags organization_id lookups (multi-tenant queries)
CREATE INDEX IF NOT EXISTS idx_nfc_tags_org ON app.nfc_tags(organization_id);

-- Add index for reviews establishment_id lookups (business-specific queries)
CREATE INDEX IF NOT EXISTS idx_reviews_est ON app.reviews(establishment_id);

-- Add composite index for nfc_tags organization_id + is_active for better performance
CREATE INDEX IF NOT EXISTS idx_nfc_tags_org_active ON app.nfc_tags(organization_id, is_active) WHERE deleted_at IS NULL;

-- Add index for reviews platform lookups
CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform);

-- Add index for reviews rating lookups
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON app.reviews(rating);

-- Add index for reviews created_at for date range queries
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON app.reviews(created_at);

-- Add composite index for reviews establishment_id + platform for business platform queries
CREATE INDEX IF NOT EXISTS idx_reviews_est_platform ON app.reviews(establishment_id, platform);

-- Add index for businesses organization_id if not exists
CREATE INDEX IF NOT EXISTS idx_businesses_org ON app.businesses(organization_id);

-- Add index for google_business_accounts organization_id if not exists
CREATE INDEX IF NOT EXISTS idx_google_business_accounts_org ON app.google_business_accounts(organization_id);
