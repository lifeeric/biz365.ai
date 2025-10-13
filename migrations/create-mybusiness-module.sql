-- Migration: Create MyBusiness Module Tables
-- Description: Establishes tables for business identity, products, services, and loyalty conversion rules

-- Schema for business identity and configuration
CREATE TABLE IF NOT EXISTS app.business_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    
    -- User Identity
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    mobile_number VARCHAR(20),
    email VARCHAR(255),
    
    -- Business Identity
    business_name VARCHAR(255),
    
    -- Business Location
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'US',
    zip_code VARCHAR(20),
    
    -- Industry Configuration
    industry VARCHAR(100),
    sub_industry VARCHAR(100),
    business_segment VARCHAR(50) CHECK (business_segment IN ('products', 'services', 'both')),
    
    -- Loyalty Conversion Rule (Global per user)
    loyalty_conversion_ratio DECIMAL(10,4) DEFAULT 1.0000, -- Dollars per 1 Biz365 point
    loyalty_conversion_enabled BOOLEAN DEFAULT true,
    
    -- Status and Metadata
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE (organization_id, user_id)
);

-- Schema for product/service categories
CREATE TABLE IF NOT EXISTS app.business_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    
    category_name VARCHAR(100) NOT NULL,
    category_type VARCHAR(20) NOT NULL CHECK (category_type IN ('product', 'service')),
    description TEXT,
    color_code VARCHAR(7) DEFAULT '#3B82F6', -- Hex color for UI
    sort_order INTEGER DEFAULT 0,
    
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE (organization_id, user_id, category_name, category_type)
);

-- Schema for products
CREATE TABLE IF NOT EXISTS app.business_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    category_id UUID REFERENCES app.business_categories(id) ON DELETE SET NULL,
    
    -- Auto-generated serial number (maintained by application)
    serial_number INTEGER NOT NULL,
    
    -- Product Details
    product_name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    price_range_min DECIMAL(12,2),
    price_range_max DECIMAL(12,2),
    
    -- Availability and Status
    is_available BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    
    -- Ordering
    sort_order INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE (organization_id, user_id, serial_number)
);

-- Schema for services
CREATE TABLE IF NOT EXISTS app.business_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    category_id UUID REFERENCES app.business_categories(id) ON DELETE SET NULL,
    
    -- Auto-generated serial number (maintained by application)
    serial_number INTEGER NOT NULL,
    
    -- Service Details
    service_name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    price_range_min DECIMAL(12,2),
    price_range_max DECIMAL(12,2),
    
    -- Availability and Status
    is_available BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    
    -- Ordering
    sort_order INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE (organization_id, user_id, serial_number)
);

-- Schema for business settings and preferences
CREATE TABLE IF NOT EXISTS app.business_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    
    -- Display Settings
    show_products BOOLEAN DEFAULT true,
    show_services BOOLEAN DEFAULT true,
    default_view VARCHAR(20) DEFAULT 'both' CHECK (default_view IN ('products', 'services', 'both')),
    
    -- Search and Filter Settings
    enable_search BOOLEAN DEFAULT true,
    enable_price_filters BOOLEAN DEFAULT true,
    enable_category_filters BOOLEAN DEFAULT true,
    
    -- Loyalty Settings
    loyalty_points_enabled BOOLEAN DEFAULT true,
    loyalty_redemption_enabled BOOLEAN DEFAULT false,
    
    -- Notification Settings
    notify_on_product_add BOOLEAN DEFAULT false,
    notify_on_service_add BOOLEAN DEFAULT false,
    notify_on_price_change BOOLEAN DEFAULT false,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE (organization_id, user_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_business_profiles_org_user ON app.business_profiles (organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_business_categories_org_user ON app.business_categories (organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_business_categories_type ON app.business_categories (category_type);
CREATE INDEX IF NOT EXISTS idx_business_products_org_user ON app.business_products (organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_business_products_category ON app.business_products (category_id);
CREATE INDEX IF NOT EXISTS idx_business_products_serial ON app.business_products (organization_id, user_id, serial_number);
CREATE INDEX IF NOT EXISTS idx_business_services_org_user ON app.business_services (organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_business_services_category ON app.business_services (category_id);
CREATE INDEX IF NOT EXISTS idx_business_services_serial ON app.business_services (organization_id, user_id, serial_number);
CREATE INDEX IF NOT EXISTS idx_business_settings_org_user ON app.business_settings (organization_id, user_id);

-- Triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS update_business_profiles_updated_at ON app.business_profiles;
DROP TRIGGER IF EXISTS update_business_categories_updated_at ON app.business_categories;
DROP TRIGGER IF EXISTS update_business_products_updated_at ON app.business_products;
DROP TRIGGER IF EXISTS update_business_services_updated_at ON app.business_services;
DROP TRIGGER IF EXISTS update_business_settings_updated_at ON app.business_settings;

-- Create triggers
CREATE TRIGGER update_business_profiles_updated_at BEFORE UPDATE ON app.business_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_business_categories_updated_at BEFORE UPDATE ON app.business_categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_business_products_updated_at BEFORE UPDATE ON app.business_products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_business_services_updated_at BEFORE UPDATE ON app.business_services FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_business_settings_updated_at BEFORE UPDATE ON app.business_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to get next serial number for products/services
CREATE OR REPLACE FUNCTION get_next_serial_number(
    p_organization_id UUID,
    p_user_id UUID,
    p_type VARCHAR(20)
) RETURNS INTEGER AS $$
DECLARE
    next_serial INTEGER;
BEGIN
    IF p_type = 'product' THEN
        SELECT COALESCE(MAX(serial_number), 0) + 1
        INTO next_serial
        FROM app.business_products
        WHERE organization_id = p_organization_id AND user_id = p_user_id;
    ELSIF p_type = 'service' THEN
        SELECT COALESCE(MAX(serial_number), 0) + 1
        INTO next_serial
        FROM app.business_services
        WHERE organization_id = p_organization_id AND user_id = p_user_id;
    ELSE
        RAISE EXCEPTION 'Invalid type: %', p_type;
    END IF;
    
    RETURN next_serial;
END;
$$ LANGUAGE plpgsql;

-- Function to reorder serial numbers after drag-and-drop
CREATE OR REPLACE FUNCTION reorder_serial_numbers(
    p_organization_id UUID,
    p_user_id UUID,
    p_type VARCHAR(20),
    p_item_ids UUID[]
) RETURNS VOID AS $$
DECLARE
    item_id UUID;
    new_serial INTEGER := 1;
BEGIN
    FOREACH item_id IN ARRAY p_item_ids
    LOOP
        IF p_type = 'product' THEN
            UPDATE app.business_products
            SET serial_number = new_serial, updated_at = NOW()
            WHERE id = item_id AND organization_id = p_organization_id AND user_id = p_user_id;
        ELSIF p_type = 'service' THEN
            UPDATE app.business_services
            SET serial_number = new_serial, updated_at = NOW()
            WHERE id = item_id AND organization_id = p_organization_id AND user_id = p_user_id;
        END IF;
        
        new_serial := new_serial + 1;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Insert default business settings for existing users
INSERT INTO app.business_settings (organization_id, user_id)
SELECT DISTINCT organization_id, id
FROM app.users
WHERE organization_id IS NOT NULL
ON CONFLICT (organization_id, user_id) DO NOTHING;

-- Insert default categories for existing users
INSERT INTO app.business_categories (organization_id, user_id, category_name, category_type, description, color_code)
SELECT DISTINCT 
    u.organization_id, 
    u.id,
    'General Products',
    'product',
    'Default product category',
    '#3B82F6'
FROM app.users u
WHERE u.organization_id IS NOT NULL
ON CONFLICT (organization_id, user_id, category_name, category_type) DO NOTHING;

INSERT INTO app.business_categories (organization_id, user_id, category_name, category_type, description, color_code)
SELECT DISTINCT 
    u.organization_id, 
    u.id,
    'General Services',
    'service',
    'Default service category',
    '#10B981'
FROM app.users u
WHERE u.organization_id IS NOT NULL
ON CONFLICT (organization_id, user_id, category_name, category_type) DO NOTHING;
