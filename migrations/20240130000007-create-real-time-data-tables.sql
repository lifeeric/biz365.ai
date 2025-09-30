-- Real-Time Data Storage Migration
-- Creates tables for comprehensive real-time data storage

-- Create campaign_analytics table
CREATE TABLE IF NOT EXISTS campaign_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    reach INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    revenue DECIMAL(10,2) NOT NULL DEFAULT 0,
    ctr DECIMAL(5,2) NOT NULL DEFAULT 0,
    conversion_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
    last_updated TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create campaign_performance table
CREATE TABLE IF NOT EXISTS campaign_performance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    reach INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    revenue DECIMAL(10,2) NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    unique_visitors INTEGER NOT NULL DEFAULT 0,
    bounce_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
    average_session_duration INTEGER NOT NULL DEFAULT 0,
    last_updated TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create whatsapp_messages table
CREATE TABLE IF NOT EXISTS whatsapp_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    message_id VARCHAR(255) NOT NULL UNIQUE,
    direction VARCHAR(20) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    message_type VARCHAR(20) NOT NULL CHECK (message_type IN ('text', 'image', 'document', 'audio', 'video', 'location', 'contact')),
    content TEXT NOT NULL,
    media_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read', 'failed')),
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create memberships table
CREATE TABLE IF NOT EXISTS memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    tier VARCHAR(20) NOT NULL DEFAULT 'bronze' CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum')),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    total_spent DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_orders INTEGER NOT NULL DEFAULT 0,
    average_order_value DECIMAL(10,2) NOT NULL DEFAULT 0,
    benefits TEXT[] NOT NULL DEFAULT '{}',
    points INTEGER NOT NULL DEFAULT 0,
    joined_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_order_date TIMESTAMP,
    notes TEXT,
    metadata JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, customer_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_campaign_analytics_campaign_id ON campaign_analytics(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_analytics_organization_id ON campaign_analytics(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaign_analytics_last_updated ON campaign_analytics(last_updated);

CREATE INDEX IF NOT EXISTS idx_campaign_performance_campaign_id ON campaign_performance(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_performance_organization_id ON campaign_performance(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaign_performance_last_updated ON campaign_performance(last_updated);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_organization_id ON whatsapp_messages(organization_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_customer_id ON whatsapp_messages(customer_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_message_id ON whatsapp_messages(message_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_timestamp ON whatsapp_messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_direction ON whatsapp_messages(direction);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_status ON whatsapp_messages(status);

CREATE INDEX IF NOT EXISTS idx_memberships_organization_id ON memberships(organization_id);
CREATE INDEX IF NOT EXISTS idx_memberships_customer_id ON memberships(customer_id);
CREATE INDEX IF NOT EXISTS idx_memberships_tier ON memberships(tier);
CREATE INDEX IF NOT EXISTS idx_memberships_status ON memberships(status);
CREATE INDEX IF NOT EXISTS idx_memberships_joined_date ON memberships(joined_date);

-- Add triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_campaign_analytics_updated_at BEFORE UPDATE ON campaign_analytics FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaign_performance_updated_at BEFORE UPDATE ON campaign_performance FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_whatsapp_messages_updated_at BEFORE UPDATE ON whatsapp_messages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_memberships_updated_at BEFORE UPDATE ON memberships FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add real-time data sync triggers
CREATE OR REPLACE FUNCTION sync_campaign_analytics()
RETURNS TRIGGER AS $$
BEGIN
    -- Update campaign performance when analytics change
    INSERT INTO campaign_performance (
        campaign_id, organization_id, reach, clicks, conversions, revenue, last_updated
    ) VALUES (
        NEW.campaign_id, NEW.organization_id, NEW.reach, NEW.clicks, NEW.conversions, NEW.revenue, CURRENT_TIMESTAMP
    ) ON CONFLICT (campaign_id) DO UPDATE SET
        reach = NEW.reach,
        clicks = NEW.clicks,
        conversions = NEW.conversions,
        revenue = NEW.revenue,
        last_updated = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER sync_campaign_analytics_trigger 
    AFTER INSERT OR UPDATE ON campaign_analytics 
    FOR EACH ROW EXECUTE FUNCTION sync_campaign_analytics();

-- Add customer metrics update trigger
CREATE OR REPLACE FUNCTION update_customer_metrics()
RETURNS TRIGGER AS $$
BEGIN
    -- Update customer total spent and orders when membership changes
    UPDATE customers SET
        total_spent = NEW.total_spent,
        total_orders = NEW.total_orders,
        average_order_value = NEW.average_order_value,
        last_order_date = NEW.last_order_date,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.customer_id;
    
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_customer_metrics_trigger 
    AFTER INSERT OR UPDATE ON memberships 
    FOR EACH ROW EXECUTE FUNCTION update_customer_metrics();

-- Create views for real-time analytics
CREATE OR REPLACE VIEW real_time_campaign_analytics AS
SELECT 
    c.id as campaign_id,
    c.campaign_name,
    c.status,
    c.reward_type,
    c.channels,
    COALESCE(ca.reach, 0) as reach,
    COALESCE(ca.clicks, 0) as clicks,
    COALESCE(ca.conversions, 0) as conversions,
    COALESCE(ca.revenue, 0) as revenue,
    COALESCE(ca.ctr, 0) as ctr,
    COALESCE(ca.conversion_rate, 0) as conversion_rate,
    ca.last_updated,
    c.created_at
FROM campaigns c
LEFT JOIN campaign_analytics ca ON c.id = ca.campaign_id
WHERE c.deleted_at IS NULL;

CREATE OR REPLACE VIEW real_time_customer_analytics AS
SELECT 
    c.id as customer_id,
    c.first_name,
    c.last_name,
    c.email,
    c.phone,
    c.tier,
    COALESCE(m.total_spent, 0) as total_spent,
    COALESCE(m.total_orders, 0) as total_orders,
    COALESCE(m.average_order_value, 0) as average_order_value,
    COALESCE(m.points, 0) as loyalty_points,
    m.tier as membership_tier,
    m.status as membership_status,
    m.joined_date,
    m.last_order_date,
    c.created_at
FROM customers c
LEFT JOIN memberships m ON c.id = m.customer_id
WHERE c.deleted_at IS NULL;

CREATE OR REPLACE VIEW real_time_whatsapp_analytics AS
SELECT 
    wm.customer_id,
    c.first_name,
    c.last_name,
    c.email,
    COUNT(wm.id) as total_messages,
    COUNT(CASE WHEN wm.direction = 'inbound' THEN 1 END) as inbound_messages,
    COUNT(CASE WHEN wm.direction = 'outbound' THEN 1 END) as outbound_messages,
    MAX(wm.timestamp) as last_message_at,
    MIN(wm.timestamp) as first_message_at,
    COUNT(CASE WHEN wm.status = 'read' THEN 1 END) as read_messages,
    COUNT(CASE WHEN wm.status = 'delivered' THEN 1 END) as delivered_messages
FROM whatsapp_messages wm
JOIN customers c ON wm.customer_id = c.id
WHERE c.deleted_at IS NULL
GROUP BY wm.customer_id, c.first_name, c.last_name, c.email;

-- Insert sample data for testing (optional)
-- This can be removed in production
INSERT INTO campaign_analytics (campaign_id, organization_id, reach, clicks, conversions, revenue, ctr, conversion_rate)
SELECT 
    c.id,
    c.organization_id,
    FLOOR(RANDOM() * 1000) + 100,
    FLOOR(RANDOM() * 100) + 10,
    FLOOR(RANDOM() * 20) + 1,
    FLOOR(RANDOM() * 500) + 50,
    FLOOR(RANDOM() * 10) + 1,
    FLOOR(RANDOM() * 5) + 1
FROM campaigns c
WHERE c.status = 'live'
LIMIT 5;

COMMENT ON TABLE campaign_analytics IS 'Real-time campaign performance analytics';
COMMENT ON TABLE campaign_performance IS 'Detailed campaign performance metrics';
COMMENT ON TABLE whatsapp_messages IS 'WhatsApp chat messages and analytics';
COMMENT ON TABLE memberships IS 'Customer membership and loyalty program data';

COMMENT ON VIEW real_time_campaign_analytics IS 'Real-time campaign analytics view';
COMMENT ON VIEW real_time_customer_analytics IS 'Real-time customer analytics view';
COMMENT ON VIEW real_time_whatsapp_analytics IS 'Real-time WhatsApp analytics view';
