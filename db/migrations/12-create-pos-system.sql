-- POS Integration System
-- Allows users to connect their POS systems and manage clients

-- POS Providers table (predefined POS systems)
CREATE TABLE IF NOT EXISTS app.pos_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    logo_url TEXT,
    website_url TEXT,
    api_documentation_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    supported_features TEXT[], -- ['inventory', 'customers', 'sales', 'analytics']
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- User POS Integrations table
CREATE TABLE IF NOT EXISTS app.user_pos_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES app.users(id) ON DELETE CASCADE,
    pos_provider_id UUID REFERENCES app.pos_providers(id) ON DELETE CASCADE,
    integration_name VARCHAR(100) NOT NULL,
    api_key VARCHAR(500),
    api_secret VARCHAR(500),
    webhook_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    sync_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'syncing', 'success', 'error'
    error_message TEXT,
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    UNIQUE(user_id, pos_provider_id, integration_name)
);

-- POS Clients table (customers from POS)
CREATE TABLE IF NOT EXISTS app.pos_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES app.users(id) ON DELETE CASCADE,
    pos_integration_id UUID REFERENCES app.user_pos_integrations(id) ON DELETE CASCADE,
    pos_client_id VARCHAR(255) NOT NULL, -- External POS client ID
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    date_of_birth DATE,
    gender VARCHAR(20),
    notes TEXT,
    tags TEXT[],
    total_orders INTEGER DEFAULT 0,
    total_spent DECIMAL(10, 2) DEFAULT 0,
    last_order_date TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    UNIQUE(pos_integration_id, pos_client_id)
);

-- POS Sync Logs table
CREATE TABLE IF NOT EXISTS app.pos_sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pos_integration_id UUID REFERENCES app.user_pos_integrations(id) ON DELETE CASCADE,
    sync_type VARCHAR(50) NOT NULL, -- 'clients', 'inventory', 'sales', 'full'
    status VARCHAR(20) NOT NULL, -- 'started', 'success', 'error'
    records_processed INTEGER DEFAULT 0,
    records_created INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    records_failed INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    duration_seconds INTEGER
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_pos_integrations_user_id ON app.user_pos_integrations(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_user_pos_integrations_provider_id ON app.user_pos_integrations(pos_provider_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_user_pos_integrations_active ON app.user_pos_integrations(is_active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pos_clients_user_id ON app.pos_clients(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_pos_clients_integration_id ON app.pos_clients(pos_integration_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_pos_clients_email ON app.pos_clients(email) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_pos_clients_phone ON app.pos_clients(phone) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_pos_clients_active ON app.pos_clients(is_active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_integration_id ON app.pos_sync_logs(pos_integration_id);
CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_status ON app.pos_sync_logs(status);
CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_started_at ON app.pos_sync_logs(started_at);

-- Insert predefined POS providers
INSERT INTO app.pos_providers (name, display_name, description, logo_url, website_url, api_documentation_url, supported_features) VALUES
('square', 'Square POS', 'Best for restaurants and retail with fast setup and low upfront cost', 'https://squareup.com/us/en/pos', 'https://squareup.com', 'https://developer.squareup.com/docs', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('clover', 'Clover POS', 'Flexible hardware with lots of local resellers', 'https://www.clover.com', 'https://www.clover.com', 'https://docs.clover.com', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('toast', 'Toast POS', 'Best all-rounder for restaurants with online ordering and KDS', 'https://pos.toasttab.com', 'https://pos.toasttab.com', 'https://developer.toasttab.com', ARRAY['inventory', 'customers', 'sales', 'analytics', 'online_ordering']),
('shopify', 'Shopify POS', 'Perfect if your store runs on Shopify', 'https://www.shopify.com/pos', 'https://www.shopify.com', 'https://shopify.dev/docs/admin-api', ARRAY['inventory', 'customers', 'sales', 'analytics', 'ecommerce']),
('lightspeed', 'Lightspeed Retail', 'Strong menu and FOH analytics', 'https://www.lightspeedhq.com/retail', 'https://www.lightspeedhq.com', 'https://developers.lightspeedhq.com', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('revel', 'Revel Systems', 'Enterprise-grade POS solution', 'https://revelsystems.com', 'https://revelsystems.com', 'https://revelsystems.com/developers', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('ncr', 'NCR Counterpoint', 'Common in chains and enterprise', 'https://www.ncr.com', 'https://www.ncr.com', 'https://developer.ncr.com', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('touchbistro', 'TouchBistro', 'Good iPad option for restaurants', 'https://www.touchbistro.com', 'https://www.touchbistro.com', 'https://www.touchbistro.com/developers', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('harbortouch', 'Harbortouch', 'Strong bar and nightlife presence', 'https://www.harbortouch.com', 'https://www.harbortouch.com', 'https://www.harbortouch.com/developers', ARRAY['inventory', 'customers', 'sales', 'analytics']),
('vagaro', 'Vagaro', 'Appointments + POS for salons and wellness', 'https://www.vagaro.com', 'https://www.vagaro.com', 'https://www.vagaro.com/developers', ARRAY['appointments', 'customers', 'sales', 'analytics']),
('mindbody', 'Mindbody', 'Appointments + POS for wellness services', 'https://www.mindbodyonline.com', 'https://www.mindbodyonline.com', 'https://developers.mindbodyonline.com', ARRAY['appointments', 'customers', 'sales', 'analytics']),
('fresha', 'Fresha', 'Appointments + POS for beauty and wellness', 'https://www.fresha.com', 'https://www.fresha.com', 'https://developers.fresha.com', ARRAY['appointments', 'customers', 'sales', 'analytics'])
ON CONFLICT (name) DO NOTHING;

-- Grant permissions to biz365_user
GRANT SELECT, INSERT, UPDATE, DELETE ON app.pos_providers TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.user_pos_integrations TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.pos_clients TO biz365_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.pos_sync_logs TO biz365_user;

-- Create function to get user's POS integrations
CREATE OR REPLACE FUNCTION app.get_user_pos_integrations(user_email TEXT)
RETURNS JSON AS $$
DECLARE
    user_record app.users%ROWTYPE;
    result JSON;
BEGIN
    -- Get user by email
    SELECT * INTO user_record FROM app.users WHERE email = user_email AND deleted_at IS NULL;

    IF user_record IS NULL THEN
        RETURN json_build_object('error', 'User not found');
    END IF;

    -- Get user's POS integrations with provider details
    SELECT json_agg(
        json_build_object(
            'id', upi.id,
            'integration_name', upi.integration_name,
            'pos_provider', json_build_object(
                'id', pp.id,
                'name', pp.name,
                'display_name', pp.display_name,
                'description', pp.description,
                'logo_url', pp.logo_url,
                'website_url', pp.website_url,
                'supported_features', pp.supported_features
            ),
            'is_active', upi.is_active,
            'last_sync_at', upi.last_sync_at,
            'sync_status', upi.sync_status,
            'error_message', upi.error_message,
            'created_at', upi.created_at
        )
    ) INTO result
    FROM app.user_pos_integrations upi
    JOIN app.pos_providers pp ON upi.pos_provider_id = pp.id
    WHERE upi.user_id = user_record.id AND upi.deleted_at IS NULL;

    RETURN COALESCE(result, '[]'::json);
END;
$$ LANGUAGE plpgsql;

-- Create function to get user's POS clients
CREATE OR REPLACE FUNCTION app.get_user_pos_clients(user_email TEXT, integration_id UUID DEFAULT NULL)
RETURNS JSON AS $$
DECLARE
    user_record app.users%ROWTYPE;
    result JSON;
BEGIN
    -- Get user by email
    SELECT * INTO user_record FROM app.users WHERE email = user_email AND deleted_at IS NULL;

    IF user_record IS NULL THEN
        RETURN json_build_object('error', 'User not found');
    END IF;

    -- Get user's POS clients
    SELECT json_agg(
        json_build_object(
            'id', pc.id,
            'pos_client_id', pc.pos_client_id,
            'name', pc.name,
            'email', pc.email,
            'phone', pc.phone,
            'address', pc.address,
            'city', pc.city,
            'state', pc.state,
            'country', pc.country,
            'postal_code', pc.postal_code,
            'total_orders', pc.total_orders,
            'total_spent', pc.total_spent,
            'last_order_date', pc.last_order_date,
            'is_active', pc.is_active,
            'created_at', pc.created_at
        )
    ) INTO result
    FROM app.pos_clients pc
    WHERE pc.user_id = user_record.id 
    AND pc.deleted_at IS NULL
    AND (integration_id IS NULL OR pc.pos_integration_id = integration_id);

    RETURN COALESCE(result, '[]'::json);
END;
$$ LANGUAGE plpgsql;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION app.get_user_pos_integrations TO biz365_user;
GRANT EXECUTE ON FUNCTION app.get_user_pos_clients TO biz365_user;
