-- Migration: Create AOV & Frequency tables
-- Description: Creates customer_metrics and orders tables for AOV and purchase frequency calculations

SET search_path TO app, public;

-- Create customer_metrics table
CREATE TABLE IF NOT EXISTS customer_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- AOV (Average Order Value) Metrics
    lifetime_aov DECIMAL(10,2) NOT NULL DEFAULT 0,
    aov_90d DECIMAL(10,2) NOT NULL DEFAULT 0,
    aov_180d DECIMAL(10,2) NOT NULL DEFAULT 0,
    aov_365d DECIMAL(10,2) NOT NULL DEFAULT 0,
    
    -- Frequency (Inter-purchase Time) Metrics
    last_gap_days INTEGER,
    avg_gap_days DECIMAL(8,2),
    median_gap_days DECIMAL(8,2),
    gap_std_days DECIMAL(8,2),
    
    -- Order Statistics
    total_orders INTEGER NOT NULL DEFAULT 0,
    total_spent DECIMAL(12,2) NOT NULL DEFAULT 0,
    first_order_at TIMESTAMP WITH TIME ZONE,
    last_order_at TIMESTAMP WITH TIME ZONE,
    
    -- Classifications
    frequency_type VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (frequency_type IN ('short', 'regular', 'wide', 'irregular', 'new')),
    aov_trend VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (aov_trend IN ('increasing', 'decreasing', 'stable', 'new')),
    
    -- Metadata
    metadata JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT unique_customer_metrics UNIQUE (customer_id, organization_id)
);

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    order_number VARCHAR(255) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'cancelled', 'refunded')),
    order_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    payment_method VARCHAR(255),
    items JSONB,
    metadata JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT unique_order_number UNIQUE (order_number, organization_id)
);

-- Create indexes for customer_metrics
CREATE INDEX IF NOT EXISTS idx_customer_metrics_customer_id ON customer_metrics(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_metrics_organization_id ON customer_metrics(organization_id);
CREATE INDEX IF NOT EXISTS idx_customer_metrics_lifetime_aov ON customer_metrics(lifetime_aov);
CREATE INDEX IF NOT EXISTS idx_customer_metrics_frequency_type ON customer_metrics(frequency_type);
CREATE INDEX IF NOT EXISTS idx_customer_metrics_last_order_at ON customer_metrics(last_order_at);

-- Create indexes for orders
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_organization_id ON orders(organization_id);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_order_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_order_date ON orders(customer_id, order_date);
CREATE INDEX IF NOT EXISTS idx_orders_org_order_date ON orders(organization_id, order_date);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_customer_metrics_updated_at') THEN
        CREATE TRIGGER update_customer_metrics_updated_at 
            BEFORE UPDATE ON customer_metrics 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_orders_updated_at') THEN
        CREATE TRIGGER update_orders_updated_at 
            BEFORE UPDATE ON orders 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Add comments
COMMENT ON TABLE customer_metrics IS 'Stores AOV and purchase frequency metrics for customers';
COMMENT ON TABLE orders IS 'Stores individual customer orders for AOV and frequency calculations';

COMMENT ON COLUMN customer_metrics.lifetime_aov IS 'Lifetime Average Order Value';
COMMENT ON COLUMN customer_metrics.aov_90d IS 'AOV for last 90 days';
COMMENT ON COLUMN customer_metrics.aov_180d IS 'AOV for last 180 days';
COMMENT ON COLUMN customer_metrics.aov_365d IS 'AOV for last 365 days';
COMMENT ON COLUMN customer_metrics.last_gap_days IS 'Days since last order';
COMMENT ON COLUMN customer_metrics.avg_gap_days IS 'Average gap between orders in days';
COMMENT ON COLUMN customer_metrics.median_gap_days IS 'Median gap between orders in days';
COMMENT ON COLUMN customer_metrics.gap_std_days IS 'Standard deviation of gaps in days';
COMMENT ON COLUMN customer_metrics.frequency_type IS 'Frequency classification: short, regular, wide, irregular, new';
COMMENT ON COLUMN customer_metrics.aov_trend IS 'AOV trend: increasing, decreasing, stable, new';

COMMENT ON COLUMN orders.order_number IS 'Unique order number within organization';
COMMENT ON COLUMN orders.amount IS 'Order total amount';
COMMENT ON COLUMN orders.currency IS 'Currency code (ISO 4217)';
COMMENT ON COLUMN orders.status IS 'Order status: pending, completed, cancelled, refunded';
COMMENT ON COLUMN orders.order_date IS 'Date when order was placed';
COMMENT ON COLUMN orders.items IS 'Order items details as JSON';
COMMENT ON COLUMN orders.metadata IS 'Additional order metadata as JSON';
