-- Migration: Enhanced Customer Module (Instruction 30)
-- Description: Creates enhanced customer tables with comprehensive data model

SET search_path TO app, public;

-- Create customer_lifecycle table
CREATE TABLE IF NOT EXISTS customer_lifecycle (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    activity_type VARCHAR(50) NOT NULL CHECK (activity_type IN ('purchase', 'campaign_engagement', 'note', 'profile_edit', 'source_change', 'segment_change', 'block', 'unblock')),
    activity_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    metadata JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add new columns to existing customers table
ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS mobile_number VARCHAR(20),
ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(20),
ADD COLUMN IF NOT EXISTS preferred_contact_method VARCHAR(20) CHECK (preferred_contact_method IN ('WhatsApp', 'Email')),
ADD COLUMN IF NOT EXISTS date_of_birth DATE,
ADD COLUMN IF NOT EXISTS anniversary_date DATE,
ADD COLUMN IF NOT EXISTS special_dates JSONB,
ADD COLUMN IF NOT EXISTS address_line1 VARCHAR(255),
ADD COLUMN IF NOT EXISTS address_line2 VARCHAR(255),
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS state VARCHAR(100),
ADD COLUMN IF NOT EXISTS zip VARCHAR(20),
ADD COLUMN IF NOT EXISTS country VARCHAR(2),
ADD COLUMN IF NOT EXISTS company_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS title VARCHAR(100),
ADD COLUMN IF NOT EXISTS industry VARCHAR(100),
ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'Manual' CHECK (source IN ('Manual', 'CSV Import', 'POS', 'Referral', 'Website')),
ADD COLUMN IF NOT EXISTS segment VARCHAR(50) CHECK (segment IN ('VIP', 'Loyal', 'Cannot Lose', 'Promising', 'Need Attention', 'About to Sleep', 'At Risk', 'Lost', 'New', 'Potential Loyalist')),
ADD COLUMN IF NOT EXISTS last_order_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS order_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS lifetime_value DECIMAL(12,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS aov DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE;

-- Rename existing columns to match new schema (smart IF-ELSE logic)
DO $$
BEGIN
    -- Rename first_name to firstName (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'first_name') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'firstName') THEN
        ALTER TABLE customers RENAME COLUMN first_name TO firstName;
    END IF;
    
    -- Rename last_name to lastName (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'last_name') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'lastName') THEN
        ALTER TABLE customers RENAME COLUMN last_name TO lastName;
    END IF;
    
    -- Skip phone rename since it's already the same name
    
    -- Rename total_orders to total_orders_old (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'total_orders') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'total_orders_old') THEN
        ALTER TABLE customers RENAME COLUMN total_orders TO total_orders_old;
    END IF;
    
    -- Rename total_spent to total_spent_old (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'total_spent') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'total_spent_old') THEN
        ALTER TABLE customers RENAME COLUMN total_spent TO total_spent_old;
    END IF;
    
    -- Rename average_order_value to average_order_value_old (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'average_order_value') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'average_order_value_old') THEN
        ALTER TABLE customers RENAME COLUMN average_order_value TO average_order_value_old;
    END IF;
    
    -- Rename last_order_date to last_order_date_old (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'last_order_date') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'last_order_date_old') THEN
        ALTER TABLE customers RENAME COLUMN last_order_date TO last_order_date_old;
    END IF;
    
    -- Rename created_at to created_at_old (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'created_at') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'created_at_old') THEN
        ALTER TABLE customers RENAME COLUMN created_at TO created_at_old;
    END IF;
    
    -- Rename updated_at to updated_at_old (only if source exists and target doesn't)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'updated_at') 
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'updated_at_old') THEN
        ALTER TABLE customers RENAME COLUMN updated_at TO updated_at_old;
    END IF;
END $$;

-- Ensure timestamp columns exist after potential renames
ALTER TABLE customers
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Migrate data from old columns to new columns (only if old columns exist)
DO $$
BEGIN
    -- Update order_count if total_orders_old exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'total_orders_old') THEN
        UPDATE customers SET order_count = COALESCE(total_orders_old, 0);
    END IF;
    
    -- Update lifetime_value if total_spent_old exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'total_spent_old') THEN
        UPDATE customers SET lifetime_value = COALESCE(total_spent_old, 0);
    END IF;
    
    -- Update aov if average_order_value_old exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'average_order_value_old') THEN
        UPDATE customers SET aov = COALESCE(average_order_value_old, 0);
    END IF;
    
    -- Update last_order_at if last_order_date_old exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'last_order_date_old') THEN
        UPDATE customers SET last_order_at = last_order_date_old;
    END IF;
    
    -- Update created_at if created_at_old exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'created_at_old') THEN
        UPDATE customers SET created_at = created_at_old;
    END IF;
    
    -- Update updated_at if updated_at_old exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'updated_at_old') THEN
        UPDATE customers SET updated_at = updated_at_old;
    END IF;
END $$;

-- Drop old columns (only if they exist)
DROP VIEW IF EXISTS real_time_customer_analytics;

ALTER TABLE customers
    DROP COLUMN IF EXISTS total_orders_old,
    DROP COLUMN IF EXISTS total_spent_old,
    DROP COLUMN IF EXISTS average_order_value_old,
    DROP COLUMN IF EXISTS last_order_date_old,
    DROP COLUMN IF EXISTS created_at_old,
    DROP COLUMN IF EXISTS updated_at_old;

DO $$
DECLARE
    first_col TEXT := 'first_name';
    last_col  TEXT := 'last_name';
    view_sql  TEXT;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = current_schema()
          AND table_name = 'customers'
          AND column_name = 'first_name'
    ) THEN
        first_col := 'first_name';
    ELSIF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = current_schema()
          AND table_name = 'customers'
          AND column_name = 'firstname'
    ) THEN
        first_col := 'firstname';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = current_schema()
          AND table_name = 'customers'
          AND column_name = 'last_name'
    ) THEN
        last_col := 'last_name';
    ELSIF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = current_schema()
          AND table_name = 'customers'
          AND column_name = 'lastname'
    ) THEN
        last_col := 'lastname';
    END IF;

    view_sql := format(
        'CREATE VIEW real_time_customer_analytics AS
         SELECT 
             c.id as customer_id,
             c.%1$I as first_name,
             c.%2$I as last_name,
             c.email,
             c.phone,
             NULL::text as tier,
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
         LEFT JOIN memberships m ON c.id = m.customer_id;',
         first_col,
         last_col
    );

    EXECUTE view_sql;
END $$;

-- Create indexes for customer_lifecycle
CREATE INDEX IF NOT EXISTS idx_customer_lifecycle_customer_id ON customer_lifecycle(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_lifecycle_organization_id ON customer_lifecycle(organization_id);
CREATE INDEX IF NOT EXISTS idx_customer_lifecycle_activity_type ON customer_lifecycle(activity_type);
CREATE INDEX IF NOT EXISTS idx_customer_lifecycle_activity_date ON customer_lifecycle(activity_date);
CREATE INDEX IF NOT EXISTS idx_customer_lifecycle_customer_activity_date ON customer_lifecycle(customer_id, activity_date);
CREATE INDEX IF NOT EXISTS idx_customer_lifecycle_org_activity_date ON customer_lifecycle(organization_id, activity_date);

-- Create indexes for enhanced customers table (only if columns exist)
DO $$
BEGIN
    -- Create indexes only if columns exist
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'mobile_number') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_mobile_number ON customers(mobile_number);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'whatsapp_number') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_whatsapp_number ON customers(whatsapp_number);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'segment') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_segment ON customers(segment);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'source') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_source ON customers(source);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'is_blocked') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_is_blocked ON customers(is_blocked);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'last_order_at') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_last_order_at ON customers(last_order_at);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'created_at') THEN
        CREATE INDEX IF NOT EXISTS idx_customers_created_at ON customers(created_at);
    END IF;
END $$;

-- Create unique constraints for email and mobile number per organization (only if columns exist)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'email') THEN
        CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_org_email_unique 
        ON customers(organization_id, email) 
        WHERE email IS NOT NULL;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'mobile_number') THEN
        CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_org_mobile_unique 
        ON customers(organization_id, mobile_number) 
        WHERE mobile_number IS NOT NULL;
    END IF;
END $$;

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at (only if columns exist)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'updated_at') THEN
        DROP TRIGGER IF EXISTS update_customers_updated_at ON customers;
        CREATE TRIGGER update_customers_updated_at 
            BEFORE UPDATE ON customers 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_customer_lifecycle_updated_at') THEN
        CREATE TRIGGER update_customer_lifecycle_updated_at 
            BEFORE UPDATE ON customer_lifecycle 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Add comments
COMMENT ON TABLE customer_lifecycle IS 'Tracks customer activities, purchases, engagements, and profile changes';
COMMENT ON COLUMN customer_lifecycle.activity_type IS 'Type of activity: purchase, campaign_engagement, note, profile_edit, source_change, segment_change, block, unblock';
COMMENT ON COLUMN customer_lifecycle.activity_date IS 'Date when activity occurred';
COMMENT ON COLUMN customer_lifecycle.title IS 'Activity title';
COMMENT ON COLUMN customer_lifecycle.description IS 'Activity description';
COMMENT ON COLUMN customer_lifecycle.metadata IS 'Activity-specific metadata as JSON';

-- Add comments for customers table columns (only if they exist)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'mobile_number') THEN
        COMMENT ON COLUMN customers.mobile_number IS 'Mobile number in E.164 format';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'whatsapp_number') THEN
        COMMENT ON COLUMN customers.whatsapp_number IS 'WhatsApp number in E.164 format (if different from mobile)';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'preferred_contact_method') THEN
        COMMENT ON COLUMN customers.preferred_contact_method IS 'Preferred contact method: WhatsApp or Email';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'date_of_birth') THEN
        COMMENT ON COLUMN customers.date_of_birth IS 'Date of birth';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'anniversary_date') THEN
        COMMENT ON COLUMN customers.anniversary_date IS 'Anniversary date';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'special_dates') THEN
        COMMENT ON COLUMN customers.special_dates IS 'Special dates array with labels as JSON';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'address_line1') THEN
        COMMENT ON COLUMN customers.address_line1 IS 'Address line 1';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'address_line2') THEN
        COMMENT ON COLUMN customers.address_line2 IS 'Address line 2 (optional)';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'city') THEN
        COMMENT ON COLUMN customers.city IS 'City';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'state') THEN
        COMMENT ON COLUMN customers.state IS 'State/Province';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'zip') THEN
        COMMENT ON COLUMN customers.zip IS 'ZIP/Postal code';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'country') THEN
        COMMENT ON COLUMN customers.country IS 'Country code (ISO 3166-1 alpha-2)';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'company_name') THEN
        COMMENT ON COLUMN customers.company_name IS 'Company name';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'title') THEN
        COMMENT ON COLUMN customers.title IS 'Job title';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'industry') THEN
        COMMENT ON COLUMN customers.industry IS 'Industry';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'source') THEN
        COMMENT ON COLUMN customers.source IS 'Customer source: Manual, CSV Import, POS, Referral, Website';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'segment') THEN
        COMMENT ON COLUMN customers.segment IS 'Customer segment: VIP, Loyal, Cannot Lose, Promising, Need Attention, About to Sleep, At Risk, Lost, New, Potential Loyalist';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'last_order_at') THEN
        COMMENT ON COLUMN customers.last_order_at IS 'Date of last order';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'order_count') THEN
        COMMENT ON COLUMN customers.order_count IS 'Total number of orders';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'lifetime_value') THEN
        COMMENT ON COLUMN customers.lifetime_value IS 'Lifetime value';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'aov') THEN
        COMMENT ON COLUMN customers.aov IS 'Average order value';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'is_blocked') THEN
        COMMENT ON COLUMN customers.is_blocked IS 'Blocks all outbound communications for this vendor';
    END IF;
END $$;
