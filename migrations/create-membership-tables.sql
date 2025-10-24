-- Customer Membership Program Tables
-- These tables manage subscription programs like Zomato Gold, Amazon Prime

-- Membership Plans (the subscription packages merchants create)
CREATE TABLE IF NOT EXISTS app.membership_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL CHECK (type IN ('bundle', 'wallet')), -- bundle = reward bundles, wallet = prepaid wallet
    price DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    duration_days INTEGER NOT NULL, -- validity period
    
    -- Benefits Configuration (JSON)
    benefits JSONB DEFAULT ('[]')::jsonb, -- e.g., [{"type": "discount", "value": 20, "description": "20% off"}]
    
    -- Terms & Conditions
    terms TEXT,
    can_club_with_loyalty BOOLEAN DEFAULT false,
    activation_delay_hours INTEGER DEFAULT 0,
    redeemable_locations VARCHAR(255) DEFAULT 'in_store', -- 'in_store', 'online', 'both'
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'inactive')),
    activated_at TIMESTAMPTZ,
    
    -- Branding
    theme_color VARCHAR(7), -- hex color
    logo_url TEXT,
    
    -- Metadata
    created_by UUID REFERENCES app.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT valid_price CHECK (price >= 0),
    CONSTRAINT valid_duration CHECK (duration_days > 0)
);

-- Customer Memberships (individual subscriptions purchased by customers)
CREATE TABLE IF NOT EXISTS app.memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    plan_id UUID,
    customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
    
    -- Membership Details
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled', 'pending_renewal')),
    start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_date TIMESTAMPTZ NOT NULL,
    auto_renew BOOLEAN DEFAULT false,
    
    -- Payment Information
    amount_paid DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    payment_method VARCHAR(50),
    payment_status VARCHAR(50) DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    transaction_id VARCHAR(255),
    
    -- Usage Tracking
    benefits_used JSONB DEFAULT ('{}')::jsonb, -- Track which benefits have been redeemed
    total_savings DECIMAL(10, 2) DEFAULT 0, -- Track total savings from membership
    
    -- Renewal Information
    renewal_reminder_sent BOOLEAN DEFAULT false,
    renewal_reminder_sent_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT valid_dates CHECK (end_date > start_date)
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'app' AND table_name = 'memberships' AND column_name = 'plan_id') THEN
        ALTER TABLE app.memberships ADD COLUMN plan_id UUID;
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'app'
          AND table_name = 'membership_plans'
          AND column_name = 'id'
    ) THEN
        IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'app'
              AND table_name = 'memberships'
              AND column_name = 'plan_id'
        ) THEN
            BEGIN
                ALTER TABLE app.memberships
                    ADD CONSTRAINT memberships_plan_id_fkey
                    FOREIGN KEY (plan_id) REFERENCES app.membership_plans(id) ON DELETE RESTRICT;
                RAISE NOTICE 'memberships_plan_id_fkey created';
            EXCEPTION WHEN duplicate_object THEN
                RAISE NOTICE 'memberships_plan_id_fkey already exists; skipping constraint creation';
            END;
        ELSE
            RAISE NOTICE 'plan_id column not present on app.memberships; skipping memberships_plan_id_fkey creation';
        END IF;
    ELSE
        RAISE NOTICE 'app.membership_plans table not present; skipping memberships.plan_id foreign key';
    END IF;
END $$;



-- Membership Transactions (payment history)
CREATE TABLE IF NOT EXISTS app.membership_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL REFERENCES app.memberships(id) ON DELETE CASCADE,
    
    type VARCHAR(50) NOT NULL CHECK (type IN ('purchase', 'renewal', 'refund')),
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    
    payment_method VARCHAR(50),
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed')),
    payment_gateway VARCHAR(50),
    transaction_id VARCHAR(255),
    gateway_response JSONB,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT valid_amount CHECK (amount >= 0)
);

-- Membership Redemptions (track when benefits are used)
CREATE TABLE IF NOT EXISTS app.membership_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL REFERENCES app.memberships(id) ON DELETE CASCADE,
    
    benefit_type VARCHAR(100) NOT NULL,
    benefit_description TEXT,
    discount_amount DECIMAL(10, 2),
    
    redeemed_at TIMESTAMPTZ DEFAULT NOW(),
    redeemed_by UUID REFERENCES app.users(id),
    
    -- Context
    order_id VARCHAR(255),
    location VARCHAR(255),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_membership_plans_org ON app.membership_plans(organization_id);
CREATE INDEX IF NOT EXISTS idx_membership_plans_status ON app.membership_plans(status);
CREATE INDEX IF NOT EXISTS idx_memberships_org ON app.memberships(organization_id);
CREATE INDEX IF NOT EXISTS idx_memberships_customer ON app.memberships(customer_id);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'app' AND table_name = 'memberships' AND column_name = 'plan_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_memberships_plan ON app.memberships(plan_id)';
    ELSE
        RAISE NOTICE 'plan_id column not present on app.memberships; skipping idx_memberships_plan';
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_memberships_status ON app.memberships(status);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'app' AND table_name = 'memberships' AND column_name = 'end_date') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_memberships_end_date ON app.memberships(end_date)';
    ELSE
        RAISE NOTICE 'end_date column not present on app.memberships; skipping idx_memberships_end_date';
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_membership_transactions_membership ON app.membership_transactions(membership_id);
CREATE INDEX IF NOT EXISTS idx_membership_redemptions_membership ON app.membership_redemptions(membership_id);

-- Update timestamps trigger
CREATE OR REPLACE FUNCTION update_membership_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS membership_plans_updated_at ON app.membership_plans;

CREATE TRIGGER membership_plans_updated_at
    BEFORE UPDATE ON app.membership_plans
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

DROP TRIGGER IF EXISTS memberships_updated_at ON app.memberships;

CREATE TRIGGER memberships_updated_at
    BEFORE UPDATE ON app.memberships
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

