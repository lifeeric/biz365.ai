-- QR Scans table migration
-- Tracks when QR codes are scanned

CREATE TABLE IF NOT EXISTS qr_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    qr_code_id UUID NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    customer_id UUID,
    scan_ip VARCHAR(45),
    user_agent TEXT,
    referrer TEXT,
    device_info JSONB,
    location_data JSONB,
    is_redeemed BOOLEAN NOT NULL DEFAULT FALSE,
    scan_timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_qr_scans_qr_code_id ON qr_scans(qr_code_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_organization_id ON qr_scans(organization_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_customer_id ON qr_scans(customer_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_scan_timestamp ON qr_scans(scan_timestamp);
CREATE INDEX IF NOT EXISTS idx_qr_scans_is_redeemed ON qr_scans(is_redeemed);

-- Add comments
COMMENT ON TABLE qr_scans IS 'Tracks QR code scans for analytics';
COMMENT ON COLUMN qr_scans.qr_code_id IS 'Reference to the QR code that was scanned';
COMMENT ON COLUMN qr_scans.customer_id IS 'Customer who scanned (null for anonymous scans)';
COMMENT ON COLUMN qr_scans.scan_ip IS 'IP address of the scanner';
COMMENT ON COLUMN qr_scans.device_info IS 'Device information (OS, browser, etc.)';
COMMENT ON COLUMN qr_scans.location_data IS 'Geographic location data if available';
COMMENT ON COLUMN qr_scans.is_redeemed IS 'Whether this scan resulted in a redemption';
