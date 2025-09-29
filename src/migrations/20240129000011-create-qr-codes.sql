-- QR Codes table migration
-- Compatible with existing PostgreSQL setup

CREATE TABLE IF NOT EXISTS qr_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    qr_code_data TEXT NOT NULL,
    qr_code_url VARCHAR(255) NOT NULL UNIQUE,
    reward_type VARCHAR(50) NOT NULL CHECK (reward_type IN ('discount', 'loyalty_points', 'cashback', 'free_item', 'custom')),
    reward_value DECIMAL(10,2),
    reward_description VARCHAR(255),
    target_segments JSONB DEFAULT '["new", "existing"]',
    terms_conditions TEXT,
    redemption_limit INTEGER,
    per_customer_limit INTEGER DEFAULT 1,
    applicable_stores JSONB,
    expiry_date TIMESTAMP,
    reminder_settings JSONB,
    landing_page_design JSONB,
    status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'expired', 'archived')),
    scan_count INTEGER NOT NULL DEFAULT 0,
    redemption_count INTEGER NOT NULL DEFAULT 0,
    created_by UUID,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_qr_codes_organization_id ON qr_codes(organization_id);
CREATE INDEX IF NOT EXISTS idx_qr_codes_qr_code_url ON qr_codes(qr_code_url);
CREATE INDEX IF NOT EXISTS idx_qr_codes_status ON qr_codes(status);
CREATE INDEX IF NOT EXISTS idx_qr_codes_created_by ON qr_codes(created_by);
CREATE INDEX IF NOT EXISTS idx_qr_codes_expiry_date ON qr_codes(expiry_date);

-- Add comments
COMMENT ON TABLE qr_codes IS 'QR codes for marketing campaigns and customer engagement';
COMMENT ON COLUMN qr_codes.name IS 'Internal name for QR code identification';
COMMENT ON COLUMN qr_codes.title IS 'Public title shown on landing page';
COMMENT ON COLUMN qr_codes.qr_code_data IS 'QR code data/content';
COMMENT ON COLUMN qr_codes.qr_code_url IS 'Unique URL for this QR code';
COMMENT ON COLUMN qr_codes.reward_type IS 'Type of reward offered';
COMMENT ON COLUMN qr_codes.reward_value IS 'Value of the reward (percentage for discount, amount for cashback, points for loyalty)';
COMMENT ON COLUMN qr_codes.target_segments IS 'Customer segments that can redeem (new, existing, both)';
COMMENT ON COLUMN qr_codes.applicable_stores IS 'Store IDs where this QR code is valid (null for all stores)';
COMMENT ON COLUMN qr_codes.scan_count IS 'Total number of scans';
COMMENT ON COLUMN qr_codes.redemption_count IS 'Total number of redemptions';
