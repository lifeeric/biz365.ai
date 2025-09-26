-- Create customers table for user customer management
-- This allows each user to manage their own customers with full CRUD operations

CREATE TABLE IF NOT EXISTS app.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    
    -- Basic Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20),
    whatsapp_number VARCHAR(20),
    
    -- Personal Details
    date_of_birth DATE,
    anniversary_date DATE,
    special_dates JSONB DEFAULT '[]'::jsonb, -- Array of special dates with labels
    
    -- Address Information
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    postal_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'US',
    
    -- Business Information
    company_name VARCHAR(255),
    job_title VARCHAR(100),
    industry VARCHAR(100),
    
    -- Customer Preferences
    preferred_contact_method VARCHAR(20) DEFAULT 'email', -- email, phone, whatsapp
    preferred_language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'UTC',
    
    -- Marketing & Communication
    newsletter_subscribed BOOLEAN DEFAULT false,
    sms_subscribed BOOLEAN DEFAULT false,
    whatsapp_subscribed BOOLEAN DEFAULT false,
    email_marketing_consent BOOLEAN DEFAULT false,
    
    -- Customer Status & Segmentation
    customer_status VARCHAR(20) DEFAULT 'active', -- active, inactive, vip, prospect
    customer_tier VARCHAR(20) DEFAULT 'standard', -- standard, premium, vip
    customer_source VARCHAR(50), -- manual, csv_import, pos_system, website, referral
    
    -- Financial Information (optional)
    credit_limit DECIMAL(10,2),
    payment_terms VARCHAR(50),
    preferred_payment_method VARCHAR(50),
    
    -- Notes & Tags
    notes TEXT,
    tags JSONB DEFAULT '[]'::jsonb, -- Array of tags for categorization
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES app.users(id),
    updated_by UUID REFERENCES app.users(id),
    
    -- Soft delete
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    
    -- Constraints
    CONSTRAINT customers_email_check CHECK (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT customers_phone_check CHECK (phone IS NULL OR phone ~* '^\+?[1-9]\d{1,14}$'),
    CONSTRAINT customers_whatsapp_check CHECK (whatsapp_number IS NULL OR whatsapp_number ~* '^\+?[1-9]\d{1,14}$'),
    CONSTRAINT customers_status_check CHECK (customer_status IN ('active', 'inactive', 'vip', 'prospect')),
    CONSTRAINT customers_tier_check CHECK (customer_tier IN ('standard', 'premium', 'vip')),
    CONSTRAINT customers_contact_method_check CHECK (preferred_contact_method IN ('email', 'phone', 'whatsapp'))
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_customers_organization_id ON app.customers(organization_id);
CREATE INDEX IF NOT EXISTS idx_customers_user_id ON app.customers(user_id);
CREATE INDEX IF NOT EXISTS idx_customers_email ON app.customers(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_phone ON app.customers(phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_whatsapp ON app.customers(whatsapp_number) WHERE whatsapp_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_status ON app.customers(customer_status);
CREATE INDEX IF NOT EXISTS idx_customers_tier ON app.customers(customer_tier);
CREATE INDEX IF NOT EXISTS idx_customers_source ON app.customers(customer_source);
CREATE INDEX IF NOT EXISTS idx_customers_created_at ON app.customers(created_at);
CREATE INDEX IF NOT EXISTS idx_customers_deleted_at ON app.customers(deleted_at);

-- Create GIN index for JSONB fields
CREATE INDEX IF NOT EXISTS idx_customers_special_dates ON app.customers USING GIN(special_dates);
CREATE INDEX IF NOT EXISTS idx_customers_tags ON app.customers USING GIN(tags);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_customers_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_customers_updated_at
    BEFORE UPDATE ON app.customers
    FOR EACH ROW
    EXECUTE FUNCTION update_customers_updated_at();

-- Create function to get customer full name
CREATE OR REPLACE FUNCTION get_customer_full_name(customer app.customers)
RETURNS TEXT AS $$
BEGIN
    RETURN COALESCE(customer.first_name || ' ' || customer.last_name, customer.first_name, customer.last_name);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Create function to get customer age
CREATE OR REPLACE FUNCTION get_customer_age(customer app.customers)
RETURNS INTEGER AS $$
BEGIN
    IF customer.date_of_birth IS NULL THEN
        RETURN NULL;
    END IF;
    RETURN EXTRACT(YEAR FROM AGE(customer.date_of_birth));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Create function to check if customer has upcoming special dates
CREATE OR REPLACE FUNCTION get_upcoming_special_dates(customer app.customers, days_ahead INTEGER DEFAULT 30)
RETURNS JSONB AS $$
DECLARE
    upcoming_dates JSONB := '[]'::jsonb;
    special_date JSONB;
    special_date_value DATE;
    days_until INTEGER;
BEGIN
    -- Check birthday
    IF customer.date_of_birth IS NOT NULL THEN
        special_date_value := DATE_TRUNC('year', CURRENT_DATE) + 
                             (EXTRACT(DAY FROM customer.date_of_birth) - 1) * INTERVAL '1 day' +
                             (EXTRACT(MONTH FROM customer.date_of_birth) - 1) * INTERVAL '1 month';
        
        -- If birthday has passed this year, get next year's birthday
        IF special_date_value < CURRENT_DATE THEN
            special_date_value := special_date_value + INTERVAL '1 year';
        END IF;
        
        days_until := EXTRACT(DAY FROM special_date_value - CURRENT_DATE);
        
        IF days_until <= days_ahead THEN
            upcoming_dates := upcoming_dates || jsonb_build_object(
                'type', 'birthday',
                'label', 'Birthday',
                'date', special_date_value,
                'days_until', days_until
            );
        END IF;
    END IF;
    
    -- Check anniversary
    IF customer.anniversary_date IS NOT NULL THEN
        special_date_value := DATE_TRUNC('year', CURRENT_DATE) + 
                             (EXTRACT(DAY FROM customer.anniversary_date) - 1) * INTERVAL '1 day' +
                             (EXTRACT(MONTH FROM customer.anniversary_date) - 1) * INTERVAL '1 month';
        
        -- If anniversary has passed this year, get next year's anniversary
        IF special_date_value < CURRENT_DATE THEN
            special_date_value := special_date_value + INTERVAL '1 year';
        END IF;
        
        days_until := EXTRACT(DAY FROM special_date_value - CURRENT_DATE);
        
        IF days_until <= days_ahead THEN
            upcoming_dates := upcoming_dates || jsonb_build_object(
                'type', 'anniversary',
                'label', 'Anniversary',
                'date', special_date_value,
                'days_until', days_until
            );
        END IF;
    END IF;
    
    -- Check custom special dates
    FOR special_date IN SELECT jsonb_array_elements(customer.special_dates)
    LOOP
        special_date_value := (special_date->>'date')::DATE;
        
        -- Adjust for current year
        special_date_value := DATE_TRUNC('year', CURRENT_DATE) + 
                             (EXTRACT(DAY FROM special_date_value) - 1) * INTERVAL '1 day' +
                             (EXTRACT(MONTH FROM special_date_value) - 1) * INTERVAL '1 month';
        
        -- If special date has passed this year, get next year's date
        IF special_date_value < CURRENT_DATE THEN
            special_date_value := special_date_value + INTERVAL '1 year';
        END IF;
        
        days_until := EXTRACT(DAY FROM special_date_value - CURRENT_DATE);
        
        IF days_until <= days_ahead THEN
            upcoming_dates := upcoming_dates || jsonb_build_object(
                'type', 'custom',
                'label', COALESCE(special_date->>'label', 'Special Date'),
                'date', special_date_value,
                'days_until', days_until
            );
        END IF;
    END LOOP;
    
    RETURN upcoming_dates;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Insert sample data for testing
INSERT INTO app.customers (
    organization_id, user_id, first_name, last_name, email, phone, whatsapp_number,
    date_of_birth, anniversary_date, special_dates,
    address_line1, city, state, postal_code,
    company_name, job_title,
    preferred_contact_method, customer_status, customer_tier, customer_source,
    notes, tags, created_by, updated_by
) VALUES 
(
    (SELECT id FROM app.organizations LIMIT 1),
    (SELECT id FROM app.users LIMIT 1),
    'John', 'Doe', 'john.doe@example.com', '+1234567890', '+1234567890',
    '1990-05-15', '2015-06-20', '[{"label": "Company Anniversary", "date": "2020-01-15"}]',
    '123 Main St', 'New York', 'NY', '10001',
    'Tech Corp', 'Software Engineer',
    'email', 'active', 'premium', 'manual',
    'VIP customer, prefers email communication', '["vip", "tech", "premium"]',
    (SELECT id FROM app.users LIMIT 1),
    (SELECT id FROM app.users LIMIT 1)
),
(
    (SELECT id FROM app.organizations LIMIT 1),
    (SELECT id FROM app.users LIMIT 1),
    'Jane', 'Smith', 'jane.smith@example.com', '+1987654321', '+1987654321',
    '1985-12-10', '2018-03-15', '[{"label": "Wedding Anniversary", "date": "2018-03-15"}]',
    '456 Oak Ave', 'Los Angeles', 'CA', '90210',
    'Marketing Inc', 'Marketing Manager',
    'whatsapp', 'active', 'standard', 'csv_import',
    'Prefers WhatsApp for quick communication', '["marketing", "standard"]',
    (SELECT id FROM app.users LIMIT 1),
    (SELECT id FROM app.users LIMIT 1)
);

-- Grant permissions (using default database user)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON app.customers TO app_user;
-- GRANT USAGE ON SEQUENCE customers_id_seq TO app_user;
