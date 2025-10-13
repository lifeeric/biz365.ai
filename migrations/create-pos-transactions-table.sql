-- Migration: Create POS Transaction History Table
-- Description: Stores purchase and transaction history from POS systems

-- Create POS Transactions table
CREATE TABLE IF NOT EXISTS app.pos_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
    
    -- Transaction Details
    transaction_id VARCHAR(255) NOT NULL, -- External POS transaction ID
    transaction_date TIMESTAMP WITH TIME ZONE NOT NULL,
    transaction_type VARCHAR(50) DEFAULT 'purchase' CHECK (transaction_type IN ('purchase', 'return', 'refund', 'exchange')),
    
    -- Financial Details
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Payment Information
    payment_method VARCHAR(50), -- 'cash', 'credit_card', 'debit_card', 'mobile_payment', etc.
    payment_status VARCHAR(50) DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded', 'partially_refunded')),
    
    -- Location & Staff
    store_location VARCHAR(255),
    register_number VARCHAR(50),
    cashier_id VARCHAR(100),
    cashier_name VARCHAR(255),
    
    -- Items (stored as JSON array)
    items JSONB DEFAULT '[]'::jsonb, -- Array of {sku, name, quantity, unit_price, total_price, category}
    
    -- Customer Information at time of purchase (snapshot)
    customer_email VARCHAR(255),
    customer_phone VARCHAR(20),
    customer_name VARCHAR(255),
    
    -- Loyalty & Rewards
    loyalty_points_earned INTEGER DEFAULT 0,
    loyalty_points_redeemed INTEGER DEFAULT 0,
    rewards_applied JSONB, -- Details of any rewards/coupons used
    
    -- Additional Data
    notes TEXT,
    metadata JSONB, -- Additional POS-specific data
    
    -- Source tracking
    pos_system VARCHAR(100), -- 'Square', 'Shopify POS', 'Toast', 'Clover', etc.
    pos_system_version VARCHAR(50),
    import_source VARCHAR(50) DEFAULT 'POS' CHECK (import_source IN ('POS', 'Manual', 'API')),
    imported_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT pos_transactions_positive_amounts CHECK (
        subtotal >= 0 AND 
        tax_amount >= 0 AND 
        discount_amount >= 0 AND 
        total_amount >= 0
    )
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_pos_transactions_organization ON app.pos_transactions(organization_id);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_customer ON app.pos_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_transaction_id ON app.pos_transactions(transaction_id);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_transaction_date ON app.pos_transactions(transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_transaction_type ON app.pos_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_payment_status ON app.pos_transactions(payment_status);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_store_location ON app.pos_transactions(store_location);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_pos_system ON app.pos_transactions(pos_system);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_imported_at ON app.pos_transactions(imported_at DESC);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_created_at ON app.pos_transactions(created_at DESC);

-- Create composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_pos_transactions_org_customer ON app.pos_transactions(organization_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_org_date ON app.pos_transactions(organization_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_customer_date ON app.pos_transactions(customer_id, transaction_date DESC);

-- Create unique constraint for external transaction ID per organization
CREATE UNIQUE INDEX IF NOT EXISTS idx_pos_transactions_org_transaction_unique 
ON app.pos_transactions(organization_id, transaction_id);

-- Create GIN index for JSONB columns for faster queries
CREATE INDEX IF NOT EXISTS idx_pos_transactions_items_gin ON app.pos_transactions USING GIN (items);
CREATE INDEX IF NOT EXISTS idx_pos_transactions_metadata_gin ON app.pos_transactions USING GIN (metadata);

-- Create trigger for updated_at
DROP TRIGGER IF EXISTS update_pos_transactions_updated_at ON app.pos_transactions;
CREATE TRIGGER update_pos_transactions_updated_at 
    BEFORE UPDATE ON app.pos_transactions 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE app.pos_transactions IS 'Stores purchase and transaction history imported from POS systems';
COMMENT ON COLUMN app.pos_transactions.transaction_id IS 'External POS system transaction ID';
COMMENT ON COLUMN app.pos_transactions.transaction_date IS 'Date and time when transaction occurred';
COMMENT ON COLUMN app.pos_transactions.transaction_type IS 'Type of transaction: purchase, return, refund, exchange';
COMMENT ON COLUMN app.pos_transactions.items IS 'JSON array of purchased items with details';
COMMENT ON COLUMN app.pos_transactions.metadata IS 'Additional POS-specific data as JSON';
COMMENT ON COLUMN app.pos_transactions.pos_system IS 'Name of the POS system (Square, Shopify POS, Toast, etc.)';
COMMENT ON COLUMN app.pos_transactions.import_source IS 'How the transaction was imported: POS, Manual, or API';

-- Create view for customer transaction summary
CREATE OR REPLACE VIEW app.customer_transaction_summary AS
SELECT 
    customer_id,
    organization_id,
    COUNT(*) as total_transactions,
    SUM(CASE WHEN transaction_type = 'purchase' THEN 1 ELSE 0 END) as purchase_count,
    SUM(CASE WHEN transaction_type = 'return' THEN 1 ELSE 0 END) as return_count,
    SUM(total_amount) as total_spent,
    AVG(total_amount) as average_transaction_value,
    MAX(transaction_date) as last_transaction_date,
    MIN(transaction_date) as first_transaction_date,
    SUM(loyalty_points_earned) as total_points_earned,
    SUM(loyalty_points_redeemed) as total_points_redeemed
FROM app.pos_transactions
WHERE transaction_type IN ('purchase', 'exchange')
GROUP BY customer_id, organization_id;

COMMENT ON VIEW app.customer_transaction_summary IS 'Aggregated transaction statistics per customer';
