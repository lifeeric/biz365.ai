-- =========================================
-- BILLING SYSTEM IMPLEMENTATION - FIXED
-- =========================================
-- Complete billing system with 14-day free trial

-- 1. Create billing_plans table
CREATE TABLE IF NOT EXISTS app.billing_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  price_monthly DECIMAL(10,2) NOT NULL DEFAULT 0,
  price_yearly DECIMAL(10,2) NOT NULL DEFAULT 0,
  max_users INTEGER NOT NULL DEFAULT 1,
  max_nfc_tags INTEGER NOT NULL DEFAULT 10,
  max_customers INTEGER NOT NULL DEFAULT 100,
  features JSONB DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create subscriptions table
CREATE TABLE IF NOT EXISTS app.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  plan_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'cancelled', 'expired', 'past_due')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  trial_start_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  trial_end_date TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '14 days'),
  current_period_start TIMESTAMP WITH TIME ZONE,
  current_period_end TIMESTAMP WITH TIME ZONE,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create billing_invoices table
CREATE TABLE IF NOT EXISTS app.billing_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
  due_date TIMESTAMP WITH TIME ZONE,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create billing_payments table
CREATE TABLE IF NOT EXISTS app.billing_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_method TEXT NOT NULL,
  payment_intent_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
  failure_reason TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Create usage_tracking table
CREATE TABLE IF NOT EXISTS app.usage_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  metric_name TEXT NOT NULL,
  metric_value INTEGER NOT NULL DEFAULT 0,
  period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(organization_id, metric_name, period_start)
);

-- 6. Add foreign key constraints AFTER tables are created
DO $$
BEGIN
    -- Add foreign key for subscriptions table
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'subscriptions_organization_id_fkey' 
        AND table_schema = 'app' 
        AND table_name = 'subscriptions'
    ) THEN
        ALTER TABLE app.subscriptions ADD CONSTRAINT subscriptions_organization_id_fkey 
        FOREIGN KEY (organization_id) REFERENCES app.organizations(id) ON DELETE CASCADE;
    END IF;

    -- Add foreign key for subscriptions plan_id
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'subscriptions_plan_id_fkey' 
        AND table_schema = 'app' 
        AND table_name = 'subscriptions'
    ) THEN
        ALTER TABLE app.subscriptions ADD CONSTRAINT subscriptions_plan_id_fkey 
        FOREIGN KEY (plan_id) REFERENCES app.billing_plans(id);
    END IF;

    -- Add foreign key for billing_invoices
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'billing_invoices_subscription_id_fkey' 
        AND table_schema = 'app' 
        AND table_name = 'billing_invoices'
    ) THEN
        ALTER TABLE app.billing_invoices ADD CONSTRAINT billing_invoices_subscription_id_fkey 
        FOREIGN KEY (subscription_id) REFERENCES app.subscriptions(id) ON DELETE CASCADE;
    END IF;

    -- Add foreign key for billing_payments
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'billing_payments_invoice_id_fkey' 
        AND table_schema = 'app' 
        AND table_name = 'billing_payments'
    ) THEN
        ALTER TABLE app.billing_payments ADD CONSTRAINT billing_payments_invoice_id_fkey 
        FOREIGN KEY (invoice_id) REFERENCES app.billing_invoices(id) ON DELETE CASCADE;
    END IF;

    -- Add foreign key for usage_tracking
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'usage_tracking_organization_id_fkey' 
        AND table_schema = 'app' 
        AND table_name = 'usage_tracking'
    ) THEN
        ALTER TABLE app.usage_tracking ADD CONSTRAINT usage_tracking_organization_id_fkey 
        FOREIGN KEY (organization_id) REFERENCES app.organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 7. Insert default billing plans
INSERT INTO app.billing_plans (name, description, price_monthly, price_yearly, max_users, max_nfc_tags, max_customers, features) VALUES
('Free Trial', '14-day free trial with full features', 0, 0, 1, 10, 100, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "email"}'),
('Starter', 'Perfect for small businesses', 29, 290, 2, 50, 500, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "email", "api_access": true}'),
('Professional', 'For growing businesses', 79, 790, 5, 200, 2000, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "priority", "api_access": true, "custom_branding": true}'),
('Enterprise', 'For large organizations', 199, 1990, 25, 1000, 10000, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "dedicated", "api_access": true, "custom_branding": true, "sso": true, "advanced_analytics": true}')
ON CONFLICT (name) DO NOTHING;

-- 8. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_subscriptions_organization_id ON app.subscriptions (organization_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON app.subscriptions (status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_trial_end_date ON app.subscriptions (trial_end_date);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_subscription_id ON app.billing_invoices (subscription_id);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_status ON app.billing_invoices (status);
CREATE INDEX IF NOT EXISTS idx_billing_payments_invoice_id ON app.billing_payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_organization_id ON app.usage_tracking (organization_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_metric_name ON app.usage_tracking (metric_name);

-- 9. Create function to check subscription status
CREATE OR REPLACE FUNCTION app.check_subscription_status(org_id UUID)
RETURNS TABLE (
  is_active BOOLEAN,
  is_trial BOOLEAN,
  trial_days_remaining INTEGER,
  plan_name TEXT,
  status TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    CASE 
      WHEN s.status = 'active' THEN TRUE
      WHEN s.status = 'trial' AND s.trial_end_date > NOW() THEN TRUE
      ELSE FALSE
    END as is_active,
    CASE 
      WHEN s.status = 'trial' AND s.trial_end_date > NOW() THEN TRUE
      ELSE FALSE
    END as is_trial,
    CASE 
      WHEN s.status = 'trial' AND s.trial_end_date > NOW() THEN EXTRACT(DAY FROM s.trial_end_date - NOW())::INTEGER
      ELSE 0
    END as trial_days_remaining,
    bp.name as plan_name,
    s.status
  FROM app.subscriptions s
  JOIN app.billing_plans bp ON s.plan_id = bp.id
  WHERE s.organization_id = org_id
  ORDER BY s.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- 10. Create function to create default subscription for new organization
CREATE OR REPLACE FUNCTION app.create_default_subscription()
RETURNS TRIGGER AS $$
DECLARE
  free_trial_plan_id UUID;
BEGIN
  -- Get the free trial plan ID
  SELECT id INTO free_trial_plan_id 
  FROM app.billing_plans 
  WHERE name = 'Free Trial' 
  LIMIT 1;
  
  -- Create default subscription
  INSERT INTO app.subscriptions (organization_id, plan_id, status, trial_start_date, trial_end_date)
  VALUES (NEW.id, free_trial_plan_id, 'trial', NOW(), NOW() + INTERVAL '14 days');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 11. Create trigger to automatically create subscription for new organizations
DROP TRIGGER IF EXISTS create_subscription_on_org_creation ON app.organizations;
CREATE TRIGGER create_subscription_on_org_creation
  AFTER INSERT ON app.organizations
  FOR EACH ROW
  EXECUTE FUNCTION app.create_default_subscription();

-- 12. Update existing organizations to have default subscriptions
INSERT INTO app.subscriptions (organization_id, plan_id, status, trial_start_date, trial_end_date)
SELECT 
  o.id,
  bp.id,
  'trial',
  NOW(),
  NOW() + INTERVAL '14 days'
FROM app.organizations o
CROSS JOIN app.billing_plans bp
WHERE bp.name = 'Free Trial'
AND NOT EXISTS (
  SELECT 1 FROM app.subscriptions s 
  WHERE s.organization_id = o.id
);

-- 13. Verify the implementation
SELECT 'Billing plans created:' as info;
SELECT name, price_monthly, price_yearly, max_users, max_nfc_tags FROM app.billing_plans;

SELECT 'Subscriptions created:' as info;
SELECT 
  s.id,
  o.name as organization_name,
  bp.name as plan_name,
  s.status,
  s.trial_end_date,
  EXTRACT(DAY FROM s.trial_end_date - NOW())::INTEGER as days_remaining
FROM app.subscriptions s
JOIN app.organizations o ON s.organization_id = o.id
JOIN app.billing_plans bp ON s.plan_id = bp.id;
