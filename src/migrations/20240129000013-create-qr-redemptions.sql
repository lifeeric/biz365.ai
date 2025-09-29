-- QR Redemptions table migration
-- Tracks reward redemptions from QR code scans

CREATE TABLE IF NOT EXISTS qr_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID NOT NULL REFERENCES qr_scans(id) ON DELETE CASCADE,
    qr_code_id UUID NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    customer_email VARCHAR(255),
    customer_phone VARCHAR(20),
    customer_name VARCHAR(255),
    store_id UUID,
    notes TEXT,
    reward_type VARCHAR(50) NOT NULL CHECK (reward_type IN ('discount', 'loyalty_points', 'cashback', 'free_item', 'custom')),
    reward_value DECIMAL(10,2) NOT NULL,
    redemption_code VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
    redemption_date TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_scan_id ON qr_redemptions(scan_id);
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_qr_code_id ON qr_redemptions(qr_code_id);
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_organization_id ON qr_redemptions(organization_id);
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_customer_email ON qr_redemptions(customer_email);
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_redemption_code ON qr_redemptions(redemption_code);
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_status ON qr_redemptions(status);
CREATE INDEX IF NOT EXISTS idx_qr_redemptions_redemption_date ON qr_redemptions(redemption_date);

-- Add comments
COMMENT ON TABLE qr_redemptions IS 'Tracks reward redemptions from QR code scans';
COMMENT ON COLUMN qr_redemptions.scan_id IS 'Reference to the scan that led to redemption';
COMMENT ON COLUMN qr_redemptions.qr_code_id IS 'Reference to the QR code';
COMMENT ON COLUMN qr_redemptions.customer_email IS 'Customer email for redemption';
COMMENT ON COLUMN qr_redemptions.customer_phone IS 'Customer phone for redemption';
COMMENT ON COLUMN qr_redemptions.redemption_code IS 'Unique code for manual verification';
COMMENT ON COLUMN qr_redemptions.status IS 'Redemption status';
