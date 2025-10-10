-- ============================================
-- BIZ365 LOYALTY ENGINE - DATABASE SCHEMA
-- POS-Driven, Mobile-Number Keyed System
-- ============================================

-- ============================================
-- 1. LOYALTY RULES TABLE
-- Admin-configurable earning rules per vendor
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  vendor_id UUID REFERENCES app.organizations(id), -- NULL = global default rule
  rule_type VARCHAR(50) NOT NULL DEFAULT 'spend_to_points', -- Future: 'visit_bonus', 'signup_bonus', etc.
  ratio_spend NUMERIC(10,2) NOT NULL DEFAULT 1.00, -- Amount spent to earn points (e.g., $1)
  ratio_points NUMERIC(10,2) NOT NULL DEFAULT 1.00, -- Points earned per ratio_spend (e.g., 1 point)
  currency VARCHAR(3) DEFAULT 'USD', -- Base currency for this rule
  active_from TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  active_until TIMESTAMP WITH TIME ZONE, -- NULL = indefinite
  version INTEGER NOT NULL DEFAULT 1, -- Rule version for audit trail
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT, -- Human-readable rule description
  created_by UUID REFERENCES app.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_rules_positive_ratios CHECK (ratio_spend > 0 AND ratio_points > 0),
  CONSTRAINT loyalty_rules_date_check CHECK (active_until IS NULL OR active_until > active_from)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_loyalty_rules_org ON app.loyalty_rules(organization_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_rules_vendor ON app.loyalty_rules(vendor_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_rules_active ON app.loyalty_rules(is_active, active_from, active_until);

-- ============================================
-- 2. LOYALTY LEDGER TABLE
-- Complete audit trail of all point transactions
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  vendor_id UUID REFERENCES app.organizations(id), -- Specific vendor for this transaction
  customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
  customer_mobile VARCHAR(20) NOT NULL, -- E.164 format for quick lookup
  
  -- Transaction details
  transaction_type VARCHAR(50) NOT NULL, -- 'earn', 'redeem', 'expire', 'refund', 'adjustment'
  points NUMERIC(10,2) NOT NULL, -- Positive for earn, negative for redeem/refund
  
  -- POS source data
  source VARCHAR(50) NOT NULL DEFAULT 'pos', -- 'pos', 'manual', 'campaign', 'signup_bonus'
  receipt_id VARCHAR(255), -- POS receipt ID for idempotency
  pos_vendor VARCHAR(100), -- POS system identifier (e.g., 'square', 'clover', 'toast')
  
  -- Financial details
  amount NUMERIC(10,2), -- Purchase amount that triggered points
  currency VARCHAR(3) DEFAULT 'USD',
  
  -- Rule snapshot (for auditability)
  rule_id UUID REFERENCES app.loyalty_rules(id),
  rule_version INTEGER, -- Rule version at time of transaction
  rule_snapshot JSONB, -- Complete rule details at transaction time
  
  -- Metadata
  notes TEXT,
  related_transaction_id UUID REFERENCES app.loyalty_ledger(id), -- For refunds/reversals
  metadata JSONB, -- Flexible storage for additional data
  
  -- Timestamps
  transaction_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_ledger_points_check CHECK (
    (transaction_type = 'earn' AND points > 0) OR
    (transaction_type IN ('redeem', 'expire', 'refund', 'adjustment') AND points <= 0) OR
    (transaction_type = 'adjustment')
  ),
  CONSTRAINT loyalty_ledger_receipt_unique UNIQUE (organization_id, receipt_id, vendor_id)
);

-- Indexes for performance and idempotency
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_customer ON app.loyalty_ledger(customer_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_mobile ON app.loyalty_ledger(customer_mobile);
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_org ON app.loyalty_ledger(organization_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_vendor ON app.loyalty_ledger(vendor_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_receipt ON app.loyalty_ledger(receipt_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_date ON app.loyalty_ledger(transaction_date);
CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_type ON app.loyalty_ledger(transaction_type);

-- ============================================
-- 3. LOYALTY BALANCES TABLE
-- Current and lifetime point balances per customer
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  vendor_id UUID REFERENCES app.organizations(id), -- NULL = global balance
  customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
  customer_mobile VARCHAR(20) NOT NULL, -- E.164 format
  
  -- Point balances
  current_points NUMERIC(10,2) NOT NULL DEFAULT 0, -- Available points
  lifetime_points_earned NUMERIC(10,2) NOT NULL DEFAULT 0, -- Total earned (never decreases)
  lifetime_points_redeemed NUMERIC(10,2) NOT NULL DEFAULT 0, -- Total redeemed
  pending_points NUMERIC(10,2) NOT NULL DEFAULT 0, -- Points pending approval/activation
  
  -- Activity tracking
  first_earn_at TIMESTAMP WITH TIME ZONE,
  last_earn_at TIMESTAMP WITH TIME ZONE,
  last_redeem_at TIMESTAMP WITH TIME ZONE,
  total_transactions INTEGER NOT NULL DEFAULT 0,
  
  -- Tier/status (for future use)
  tier VARCHAR(50) DEFAULT 'bronze', -- 'bronze', 'silver', 'gold', 'vip'
  tier_qualified_at TIMESTAMP WITH TIME ZONE,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_balances_unique UNIQUE (organization_id, customer_id, vendor_id),
  CONSTRAINT loyalty_balances_positive CHECK (current_points >= 0 AND lifetime_points_earned >= 0)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_loyalty_balances_customer ON app.loyalty_balances(customer_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_balances_mobile ON app.loyalty_balances(customer_mobile);
CREATE INDEX IF NOT EXISTS idx_loyalty_balances_org ON app.loyalty_balances(organization_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_balances_vendor ON app.loyalty_balances(vendor_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_balances_tier ON app.loyalty_balances(tier);
CREATE INDEX IF NOT EXISTS idx_loyalty_balances_current_points ON app.loyalty_balances(current_points);

-- ============================================
-- 4. LOYALTY TIER DEFINITIONS (Future-ready)
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  vendor_id UUID REFERENCES app.organizations(id),
  
  tier_name VARCHAR(50) NOT NULL, -- 'bronze', 'silver', 'gold', 'vip'
  tier_level INTEGER NOT NULL, -- 1, 2, 3, 4 (for ordering)
  
  -- Qualification criteria
  points_threshold NUMERIC(10,2) NOT NULL, -- Minimum lifetime points to qualify
  spend_threshold NUMERIC(10,2), -- Optional: minimum lifetime spend
  visits_threshold INTEGER, -- Optional: minimum number of visits
  
  -- Benefits
  points_multiplier NUMERIC(10,2) DEFAULT 1.0, -- Earn multiplier (e.g., 1.5x for gold)
  perks JSONB, -- Additional benefits (free shipping, birthday bonus, etc.)
  
  -- Display
  color_hex VARCHAR(7), -- Badge color
  icon_url TEXT,
  description TEXT,
  
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  CONSTRAINT loyalty_tiers_unique UNIQUE (organization_id, vendor_id, tier_name),
  CONSTRAINT loyalty_tiers_positive CHECK (points_threshold >= 0 AND tier_level > 0)
);

CREATE INDEX IF NOT EXISTS idx_loyalty_tiers_org ON app.loyalty_tiers(organization_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_tiers_vendor ON app.loyalty_tiers(vendor_id);

-- ============================================
-- 5. POS INTEGRATION QUEUE (for reliability)
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_pos_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  vendor_id UUID,
  
  -- POS data
  receipt_id VARCHAR(255) NOT NULL,
  customer_mobile VARCHAR(20) NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  currency VARCHAR(3) NOT NULL,
  pos_vendor VARCHAR(100),
  pos_timestamp TIMESTAMP WITH TIME ZONE,
  
  -- Processing status
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  
  -- Raw data
  raw_data JSONB, -- Complete POS payload
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMP WITH TIME ZONE,
  
  CONSTRAINT loyalty_pos_queue_status CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'unknown_customer'))
);

CREATE INDEX IF NOT EXISTS idx_loyalty_pos_queue_status ON app.loyalty_pos_queue(status);
CREATE INDEX IF NOT EXISTS idx_loyalty_pos_queue_org ON app.loyalty_pos_queue(organization_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_pos_queue_receipt ON app.loyalty_pos_queue(receipt_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_pos_queue_mobile ON app.loyalty_pos_queue(customer_mobile);

-- ============================================
-- 6. TRIGGERS FOR AUTO-UPDATE
-- ============================================

-- Update loyalty_rules.updated_at on change
CREATE OR REPLACE FUNCTION update_loyalty_rules_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loyalty_rules_update_timestamp
BEFORE UPDATE ON app.loyalty_rules
FOR EACH ROW
EXECUTE FUNCTION update_loyalty_rules_timestamp();

-- Update loyalty_balances.updated_at on change
CREATE OR REPLACE FUNCTION update_loyalty_balances_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loyalty_balances_update_timestamp
BEFORE UPDATE ON app.loyalty_balances
FOR EACH ROW
EXECUTE FUNCTION update_loyalty_balances_timestamp();

-- ============================================
-- 7. COMMENTS FOR DOCUMENTATION
-- ============================================
COMMENT ON TABLE app.loyalty_rules IS 'Admin-configurable earning rules per vendor or global';
COMMENT ON TABLE app.loyalty_ledger IS 'Complete audit trail of all loyalty point transactions';
COMMENT ON TABLE app.loyalty_balances IS 'Current and lifetime point balances per customer';
COMMENT ON TABLE app.loyalty_tiers IS 'Tier definitions for customer segmentation and benefits';
COMMENT ON TABLE app.loyalty_pos_queue IS 'Queue for POS transactions awaiting processing';

COMMENT ON COLUMN app.loyalty_ledger.receipt_id IS 'POS receipt ID for idempotency - prevents double-awards';
COMMENT ON COLUMN app.loyalty_ledger.rule_snapshot IS 'Complete rule details at transaction time for auditability';
COMMENT ON COLUMN app.loyalty_balances.customer_mobile IS 'E.164 format mobile number - primary customer key';

-- ============================================
-- END OF LOYALTY ENGINE SCHEMA
-- ============================================
