-- =========================================
-- STEP 2: ADD CONSTRAINTS AND DATA
-- =========================================
-- Run this AFTER the tables are created

-- 1. Add foreign key constraints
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

-- 2. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_subscriptions_organization_id ON app.subscriptions (organization_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON app.subscriptions (status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_trial_end_date ON app.subscriptions (trial_end_date);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_subscription_id ON app.billing_invoices (subscription_id);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_status ON app.billing_invoices (status);
CREATE INDEX IF NOT EXISTS idx_billing_payments_invoice_id ON app.billing_payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_organization_id ON app.usage_tracking (organization_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_metric_name ON app.usage_tracking (metric_name);

-- 3. Create function to check subscription status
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

-- 4. Create function to create default subscription for new organization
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

-- 5. Create trigger to automatically create subscription for new organizations
DROP TRIGGER IF EXISTS create_subscription_on_org_creation ON app.organizations;
CREATE TRIGGER create_subscription_on_org_creation
  AFTER INSERT ON app.organizations
  FOR EACH ROW
  EXECUTE FUNCTION app.create_default_subscription();

-- 6. Update existing organizations to have default subscriptions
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

-- 7. Verify everything is working
SELECT 'Billing system setup completed!' as status;
