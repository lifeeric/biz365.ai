-- Foundation Schema Migration
-- Creates core tables required for Biz365 application
-- This MUST run before all other migrations

-- Create app schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS app;

-- Set search path for this migration
SET search_path TO app, public;

-- =====================================================
-- CORE TABLE: organizations
-- =====================================================
CREATE TABLE IF NOT EXISTS app.organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255),
    industry VARCHAR(100),
    size VARCHAR(50),
    website VARCHAR(255),
    phone VARCHAR(20),
    email VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    zip_code VARCHAR(20),
    timezone VARCHAR(50) DEFAULT 'UTC',
    currency VARCHAR(3) DEFAULT 'USD',
    is_demo BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_organizations_slug ON app.organizations(slug) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_organizations_active ON app.organizations(is_active) WHERE deleted_at IS NULL;

-- =====================================================
-- CORE TABLE: users
-- =====================================================
CREATE TABLE IF NOT EXISTS app.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    full_name VARCHAR(255),
    password_hash VARCHAR(255),
    google_id VARCHAR(255),
    apple_id VARCHAR(255),
    phone VARCHAR(20),
    avatar_url TEXT,
    role VARCHAR(50) DEFAULT 'user',
    organization_id UUID REFERENCES app.organizations(id) ON DELETE SET NULL,
    email_verified_at TIMESTAMP WITH TIME ZONE,
    phone_verified_at TIMESTAMP WITH TIME ZONE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    onboarding_completed BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    preferences JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_active ON app.users(email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id_active ON app.users(google_id) WHERE google_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_apple_id_active ON app.users(apple_id) WHERE apple_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_organization_id ON app.users(organization_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON app.users(role);

-- =====================================================
-- CORE TABLE: organization_members
-- =====================================================
CREATE TABLE IF NOT EXISTS app.organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'member',
    permissions JSONB DEFAULT '[]'::jsonb,
    invited_by UUID REFERENCES app.users(id),
    invited_at TIMESTAMP WITH TIME ZONE,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_organization_members_user_org_active ON app.organization_members(user_id, organization_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_organization_members_owner ON app.organization_members(user_id) WHERE role = 'owner' AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_organization_members_org_owner ON app.organization_members(organization_id) WHERE role = 'owner' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_organization_members_user_id ON app.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_organization_members_organization_id ON app.organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_organization_members_role ON app.organization_members(role);

-- =====================================================
-- CORE TABLE: customers
-- =====================================================
CREATE TABLE IF NOT EXISTS app.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(20),
    mobile_number VARCHAR(20),
    date_of_birth DATE,
    gender VARCHAR(20),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    zip_code VARCHAR(20),
    tags TEXT[],
    custom_fields JSONB DEFAULT '{}'::jsonb,
    source VARCHAR(100),
    notes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    total_visits INTEGER DEFAULT 0,
    total_spend DECIMAL(10, 2) DEFAULT 0,
    average_spend DECIMAL(10, 2) DEFAULT 0,
    last_visit_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_customers_organization_id ON app.customers(organization_id);
CREATE INDEX IF NOT EXISTS idx_customers_email ON app.customers(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_phone ON app.customers(phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_mobile ON app.customers(mobile_number) WHERE mobile_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_active ON app.customers(is_active, organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_customers_tags ON app.customers USING GIN(tags) WHERE deleted_at IS NULL;

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION app.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers for updated_at
DROP TRIGGER IF EXISTS update_organizations_updated_at ON app.organizations;
CREATE TRIGGER update_organizations_updated_at
    BEFORE UPDATE ON app.organizations
    FOR EACH ROW
    EXECUTE FUNCTION app.update_updated_at_column();

DROP TRIGGER IF EXISTS update_users_updated_at ON app.users;
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON app.users
    FOR EACH ROW
    EXECUTE FUNCTION app.update_updated_at_column();

DROP TRIGGER IF EXISTS update_organization_members_updated_at ON app.organization_members;
CREATE TRIGGER update_organization_members_updated_at
    BEFORE UPDATE ON app.organization_members
    FOR EACH ROW
    EXECUTE FUNCTION app.update_updated_at_column();

DROP TRIGGER IF EXISTS update_customers_updated_at ON app.customers;
CREATE TRIGGER update_customers_updated_at
    BEFORE UPDATE ON app.customers
    FOR EACH ROW
    EXECUTE FUNCTION app.update_updated_at_column();

-- =====================================================
-- GRANT PERMISSIONS
-- =====================================================
GRANT USAGE ON SCHEMA app TO biz365_user;
GRANT ALL ON ALL TABLES IN SCHEMA app TO biz365_user;
GRANT ALL ON ALL SEQUENCES IN SCHEMA app TO biz365_user;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA app TO biz365_user;

-- Set default privileges for future objects
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT ALL ON TABLES TO biz365_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT ALL ON SEQUENCES TO biz365_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT ALL ON FUNCTIONS TO biz365_user;
