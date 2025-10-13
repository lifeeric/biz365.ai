-- ============================================
-- BILLING PLANS AND SUBSCRIPTION SYSTEM
-- ============================================

-- Create billing_plans table
CREATE TABLE IF NOT EXISTS app.billing_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Plan details
  name VARCHAR(100) NOT NULL,
  description TEXT,
  
  -- Pricing
  monthly_price DECIMAL(10, 2) NOT NULL,
  yearly_price DECIMAL(10, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  
  -- Stripe integration
  stripe_price_id_monthly VARCHAR(255),
  stripe_price_id_yearly VARCHAR(255),
  stripe_product_id VARCHAR(255),
  
  -- Features and limits
  features JSONB DEFAULT '[]'::jsonb,
  limits JSONB DEFAULT '{}'::jsonb,
  
  -- Status
  status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  
  -- Display order
  display_order INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Update subscriptions table to add Stripe fields if they don't exist
-- Note: If you get permission errors, ask your DBA to run these ALTER statements
-- or skip this section if subscriptions table already has these columns

-- Uncomment these if you have permission to alter the subscriptions table:
/*
DO $$ 
BEGIN
  -- Add stripe_subscription_id if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'stripe_subscription_id'
  ) THEN
    ALTER TABLE app.subscriptions ADD COLUMN stripe_subscription_id VARCHAR(255) UNIQUE;
  END IF;

  -- Add stripe_customer_id if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'stripe_customer_id'
  ) THEN
    ALTER TABLE app.subscriptions ADD COLUMN stripe_customer_id VARCHAR(255);
  END IF;

  -- Add billing_cycle if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'billing_cycle'
  ) THEN
    ALTER TABLE app.subscriptions ADD COLUMN billing_cycle VARCHAR(20) DEFAULT 'monthly';
  END IF;

  -- Add current_period_start if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'current_period_start'
  ) THEN
    ALTER TABLE app.subscriptions ADD COLUMN current_period_start TIMESTAMP WITH TIME ZONE;
  END IF;

  -- Add current_period_end if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'current_period_end'
  ) THEN
    ALTER TABLE app.subscriptions ADD COLUMN current_period_end TIMESTAMP WITH TIME ZONE;
  END IF;

  -- Add canceled_at if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'canceled_at'
  ) THEN
    ALTER TABLE app.subscriptions ADD COLUMN canceled_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;
*/

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_billing_plans_status ON app.billing_plans(status);
CREATE INDEX IF NOT EXISTS idx_billing_plans_display_order ON app.billing_plans(display_order);

-- Create subscription indexes only if columns exist
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'stripe_subscription_id'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_subscription ON app.subscriptions(stripe_subscription_id);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'stripe_customer_id'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_customer ON app.subscriptions(stripe_customer_id);
  END IF;
END $$;

-- Create trigger for updated_at
DROP TRIGGER IF EXISTS update_billing_plans_updated_at ON app.billing_plans;
CREATE TRIGGER update_billing_plans_updated_at 
  BEFORE UPDATE ON app.billing_plans
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- Insert default billing plans
INSERT INTO app.billing_plans (
  name,
  description,
  monthly_price,
  yearly_price,
  currency,
  features,
  limits,
  display_order,
  status
) VALUES 
(
  'Starter',
  'Perfect for small businesses getting started',
  29.00,
  290.00,
  'USD',
  '["Up to 500 customers", "1,000 SMS/month", "5,000 emails/month", "500 WhatsApp messages/month", "Basic analytics", "Email support"]'::jsonb,
  '{"customers": 500, "smsPerMonth": 1000, "emailPerMonth": 5000, "whatsappPerMonth": 500}'::jsonb,
  1,
  'active'
),
(
  'Professional',
  'For growing businesses with advanced needs',
  79.00,
  790.00,
  'USD',
  '["Up to 2,500 customers", "5,000 SMS/month", "25,000 emails/month", "2,500 WhatsApp messages/month", "Advanced analytics", "Campaign automation", "Priority support"]'::jsonb,
  '{"customers": 2500, "smsPerMonth": 5000, "emailPerMonth": 25000, "whatsappPerMonth": 2500}'::jsonb,
  2,
  'active'
),
(
  'Enterprise',
  'For large organizations with unlimited needs',
  199.00,
  1990.00,
  'USD',
  '["Unlimited customers", "25,000 SMS/month", "Unlimited emails", "10,000 WhatsApp messages/month", "Custom analytics", "Advanced automation", "Dedicated support", "API access", "Custom integrations"]'::jsonb,
  '{"customers": -1, "smsPerMonth": 25000, "emailPerMonth": -1, "whatsappPerMonth": 10000}'::jsonb,
  3,
  'active'
)
ON CONFLICT DO NOTHING;

-- Grant permissions
-- GRANT SELECT, INSERT, UPDATE ON app.billing_plans TO biz365_app;
-- GRANT SELECT, UPDATE ON app.subscriptions TO biz365_app;

