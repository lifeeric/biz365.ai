-- ============================================
-- PAYMENT GATEWAY DATABASE SCHEMA
-- Stripe Payment Integration
-- ============================================

-- Create payments table
CREATE TABLE IF NOT EXISTS app.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Organization & User references
  organization_id UUID REFERENCES app.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES app.users(id) ON DELETE SET NULL,
  
  -- Stripe specific IDs
  stripe_session_id VARCHAR(255) UNIQUE,
  stripe_customer_id VARCHAR(255),
  stripe_payment_intent_id VARCHAR(255),
  stripe_subscription_id VARCHAR(255),
  
  -- Payment details
  amount DECIMAL(12, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  payment_method VARCHAR(50),
  
  -- Transaction type
  transaction_type VARCHAR(50) DEFAULT 'one_time', -- 'one_time', 'subscription', 'recurring'
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  description TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create payment_transactions table for detailed transaction history
CREATE TABLE IF NOT EXISTS app.payment_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Reference to parent payment
  payment_id UUID REFERENCES app.payments(id) ON DELETE CASCADE,
  
  -- Stripe transaction ID
  stripe_payment_intent_id VARCHAR(255) UNIQUE,
  stripe_charge_id VARCHAR(255),
  
  -- Transaction details
  amount DECIMAL(12, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  status VARCHAR(50) NOT NULL,
  
  -- Failure details
  failure_code VARCHAR(100),
  failure_message TEXT,
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Subscriptions table already exists from membership system
-- Skipping subscription table creation (use existing table)

-- Create refunds table
CREATE TABLE IF NOT EXISTS app.refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Reference to original payment
  payment_id UUID REFERENCES app.payments(id) ON DELETE CASCADE,
  
  -- Stripe refund details
  stripe_refund_id VARCHAR(255) UNIQUE NOT NULL,
  stripe_charge_id VARCHAR(255),
  
  -- Refund details
  amount DECIMAL(12, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  reason VARCHAR(100),
  status VARCHAR(50) NOT NULL,
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

-- Payments indexes
CREATE INDEX IF NOT EXISTS idx_payments_organization ON app.payments(organization_id);
CREATE INDEX IF NOT EXISTS idx_payments_user ON app.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON app.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_session ON app.payments(stripe_session_id);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_customer ON app.payments(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON app.payments(created_at DESC);

-- Payment transactions indexes
CREATE INDEX IF NOT EXISTS idx_payment_transactions_payment ON app.payment_transactions(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON app.payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_stripe_payment_intent ON app.payment_transactions(stripe_payment_intent_id);

-- Subscriptions indexes (add only Stripe-specific index if column exists)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'app' AND table_name = 'subscriptions' AND column_name = 'stripe_subscription_id'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_subscription ON app.subscriptions(stripe_subscription_id);
  END IF;
END $$;

-- Refunds indexes
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON app.refunds(payment_id);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON app.refunds(status);
CREATE INDEX IF NOT EXISTS idx_refunds_stripe_refund ON app.refunds(stripe_refund_id);

-- ============================================
-- CONSTRAINTS
-- ============================================

-- Payment status check
ALTER TABLE app.payments 
  DROP CONSTRAINT IF EXISTS payments_status_check,
  ADD CONSTRAINT payments_status_check 
  CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'canceled', 'refunded'));

-- Transaction status check
ALTER TABLE app.payment_transactions
  DROP CONSTRAINT IF EXISTS payment_transactions_status_check,
  ADD CONSTRAINT payment_transactions_status_check
  CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'canceled'));

-- Subscription status check (skip if subscriptions table already has constraints)
-- ALTER TABLE app.subscriptions
--   DROP CONSTRAINT IF EXISTS subscriptions_status_check,
--   ADD CONSTRAINT subscriptions_status_check
--   CHECK (status IN ('active', 'canceled', 'past_due', 'incomplete', 'incomplete_expired', 'trialing', 'unpaid'));

-- Refund status check
ALTER TABLE app.refunds
  DROP CONSTRAINT IF EXISTS refunds_status_check,
  ADD CONSTRAINT refunds_status_check
  CHECK (status IN ('pending', 'succeeded', 'failed', 'canceled'));

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function update_updated_at_column already exists from previous migrations
-- Skipping function creation

-- Apply updated_at triggers to all payment tables
DROP TRIGGER IF EXISTS update_payments_updated_at ON app.payments;
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON app.payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_payment_transactions_updated_at ON app.payment_transactions;
CREATE TRIGGER update_payment_transactions_updated_at BEFORE UPDATE ON app.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Skip subscriptions trigger if table already has triggers
-- DROP TRIGGER IF EXISTS update_subscriptions_updated_at ON app.subscriptions;
-- CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON app.subscriptions
--   FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_refunds_updated_at ON app.refunds;
CREATE TRIGGER update_refunds_updated_at BEFORE UPDATE ON app.refunds
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- VIEWS FOR REPORTING
-- ============================================

-- Payment summary view
CREATE OR REPLACE VIEW app.payment_summary AS
SELECT 
  p.id,
  p.organization_id,
  p.user_id,
  p.amount,
  p.currency,
  p.status,
  p.payment_method,
  p.transaction_type,
  p.created_at,
  o.name as organization_name,
  u.email as user_email,
  COUNT(pt.id) as transaction_count
FROM app.payments p
LEFT JOIN app.organizations o ON p.organization_id = o.id
LEFT JOIN app.users u ON p.user_id = u.id
LEFT JOIN app.payment_transactions pt ON p.id = pt.payment_id
GROUP BY p.id, o.name, u.email;

-- Subscription summary view (skip - using existing subscriptions table)

-- ============================================
-- SAMPLE DATA FOR TESTING (OPTIONAL)
-- ============================================

-- Uncomment to insert sample test data
/*
INSERT INTO app.payments (
  organization_id,
  user_id,
  stripe_session_id,
  stripe_customer_id,
  amount,
  currency,
  status,
  payment_method,
  transaction_type,
  description
) VALUES (
  (SELECT id FROM app.organizations LIMIT 1),
  (SELECT id FROM app.users LIMIT 1),
  'cs_test_sample123',
  'cus_test_sample123',
  99.99,
  'USD',
  'completed',
  'card',
  'one_time',
  'Sample test payment'
);
*/

-- Grant permissions (adjust as needed for your role setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO biz365_app;
-- GRANT SELECT ON ALL VIEWS IN SCHEMA app TO biz365_app;
