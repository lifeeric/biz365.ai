-- Migration: Add missing indexes for performance optimization
-- Description: Add indexes for multi-tenant queries and business-specific lookups

DO $$
BEGIN
    IF to_regclass('app.nfc_tags') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_nfc_tags_org ON app.nfc_tags(organization_id)';
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_nfc_tags_org_active ON app.nfc_tags(organization_id, is_active) WHERE deleted_at IS NULL';
    ELSE
        RAISE NOTICE 'app.nfc_tags table not present; skipping related indexes';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.reviews') IS NOT NULL THEN
        IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'app'
              AND table_name = 'reviews'
              AND column_name = 'business_id'
        ) THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reviews_business ON app.reviews(business_id)';
        END IF;
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform)';
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reviews_rating ON app.reviews(rating)';
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON app.reviews(created_at)';
        IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'app'
              AND table_name = 'reviews'
              AND column_name = 'business_id'
        ) THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reviews_business_platform ON app.reviews(business_id, platform)';
        END IF;
    ELSE
        RAISE NOTICE 'app.reviews table not present; skipping related indexes';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.businesses') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_businesses_org ON app.businesses(organization_id)';
    ELSE
        RAISE NOTICE 'app.businesses table not present; skipping related indexes';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('app.google_business_accounts') IS NOT NULL THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_google_business_accounts_org ON app.google_business_accounts(organization_id)';
    ELSE
        RAISE NOTICE 'app.google_business_accounts table not present; skipping related indexes';
    END IF;
END $$;
