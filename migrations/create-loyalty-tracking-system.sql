-- Migration: Create Comprehensive Loyalty Tracking System
-- Description: Implements Biz365 loyalty tracking with mobile number as unique key

-- ============================================
-- 1. LOYALTY PROGRAM CONFIGURATION
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  
  -- Program Configuration
  program_name VARCHAR(255) NOT NULL DEFAULT 'Biz365 Loyalty',
  program_description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  -- Conversion Rates (USD-based)
  points_per_dollar DECIMAL(10,4) NOT NULL DEFAULT 1.0000, -- 1 point per $1 USD
  dollar_per_point DECIMAL(10,4) NOT NULL DEFAULT 0.0100,   -- $0.01 per point
  
  -- Minimum/Maximum Rules
  min_purchase_amount DECIMAL(10,2) DEFAULT 1.00, -- Minimum $1 purchase
  max_points_per_transaction INTEGER DEFAULT 1000,
  min_points_to_redeem INTEGER DEFAULT 100,
  
  -- Expiration Rules
  points_expire_days INTEGER DEFAULT 365, -- Points expire after 1 year
  auto_expire_enabled BOOLEAN DEFAULT true,
  
  -- Tier Configuration
  enable_tiers BOOLEAN DEFAULT false,
  tier_calculation_method VARCHAR(50) DEFAULT 'points' CHECK (tier_calculation_method IN ('points', 'spend', 'frequency')),
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_programs_unique_per_org UNIQUE (organization_id),
  CONSTRAINT loyalty_programs_positive_rates CHECK (points_per_dollar > 0 AND dollar_per_point > 0)
);

-- ============================================
-- 2. LOYALTY TIERS (Optional)
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loyalty_program_id UUID NOT NULL REFERENCES app.loyalty_programs(id) ON DELETE CASCADE,
  
  -- Tier Details
  tier_name VARCHAR(100) NOT NULL, -- 'Bronze', 'Silver', 'Gold', 'VIP'
  tier_level INTEGER NOT NULL, -- 1, 2, 3, 4 (higher = better)
  tier_color VARCHAR(7) DEFAULT '#8B4513', -- Hex color for UI
  
  -- Qualification Requirements
  min_points INTEGER DEFAULT 0,
  min_spend DECIMAL(10,2) DEFAULT 0,
  min_transactions INTEGER DEFAULT 0,
  
  -- Benefits
  bonus_multiplier DECIMAL(3,2) DEFAULT 1.00, -- 1.0x, 1.5x, 2.0x points
  special_benefits TEXT[], -- Array of benefit descriptions
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_tiers_unique_per_program UNIQUE (loyalty_program_id, tier_level),
  CONSTRAINT loyalty_tiers_positive_level CHECK (tier_level > 0),
  CONSTRAINT loyalty_tiers_positive_multiplier CHECK (bonus_multiplier >= 1.0)
);

-- ============================================
-- 3. CUSTOMER LOYALTY BALANCES
-- ============================================
CREATE TABLE IF NOT EXISTS app.customer_loyalty_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
  loyalty_program_id UUID NOT NULL REFERENCES app.loyalty_programs(id) ON DELETE CASCADE,
  
  -- Unique Mobile Number (Primary Key for Loyalty)
  customer_mobile VARCHAR(20) NOT NULL, -- E.164 format (+1XXXXXXXXXX)
  
  -- Point Balances
  current_points DECIMAL(12,2) NOT NULL DEFAULT 0, -- Available points
  lifetime_points_earned DECIMAL(12,2) NOT NULL DEFAULT 0, -- Total earned (never decreases)
  lifetime_points_redeemed DECIMAL(12,2) NOT NULL DEFAULT 0, -- Total redeemed
  pending_points DECIMAL(12,2) NOT NULL DEFAULT 0, -- Points pending approval
  expired_points DECIMAL(12,2) NOT NULL DEFAULT 0, -- Points that have expired
  
  -- Financial Tracking (USD)
  lifetime_spend_usd DECIMAL(12,2) NOT NULL DEFAULT 0, -- Total spend in USD
  last_purchase_amount_usd DECIMAL(10,2) DEFAULT 0, -- Last purchase amount
  average_purchase_usd DECIMAL(10,2) DEFAULT 0, -- Average purchase amount
  
  -- Activity Tracking
  total_transactions INTEGER NOT NULL DEFAULT 0,
  first_purchase_at TIMESTAMP WITH TIME ZONE,
  last_purchase_at TIMESTAMP WITH TIME ZONE,
  last_points_earned_at TIMESTAMP WITH TIME ZONE,
  last_points_redeemed_at TIMESTAMP WITH TIME ZONE,
  
  -- Tier Information
  current_tier_id UUID REFERENCES app.loyalty_tiers(id),
  tier_qualified_at TIMESTAMP WITH TIME ZONE,
  next_tier_points_needed INTEGER DEFAULT 0,
  
  -- Status
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_blocked BOOLEAN NOT NULL DEFAULT false,
  block_reason TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT customer_loyalty_unique_per_org UNIQUE (organization_id, customer_mobile),
  CONSTRAINT customer_loyalty_positive_points CHECK (current_points >= 0 AND lifetime_points_earned >= 0),
  CONSTRAINT customer_loyalty_positive_spend CHECK (lifetime_spend_usd >= 0)
);

-- ============================================
-- 4. LOYALTY TRANSACTIONS (Detailed History)
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
  loyalty_balance_id UUID NOT NULL REFERENCES app.customer_loyalty_balances(id) ON DELETE CASCADE,
  
  -- Transaction Details
  transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('earn', 'redeem', 'expire', 'adjust', 'bonus', 'refund')),
  transaction_source VARCHAR(100) NOT NULL, -- 'pos_purchase', 'feedback', 'campaign', 'manual', 'referral'
  
  -- Point Details
  points_amount DECIMAL(12,2) NOT NULL, -- Positive for earn, negative for redeem
  points_before DECIMAL(12,2) NOT NULL, -- Balance before transaction
  points_after DECIMAL(12,2) NOT NULL, -- Balance after transaction
  
  -- Financial Details (USD)
  purchase_amount_usd DECIMAL(10,2) DEFAULT 0, -- Purchase amount that earned points
  conversion_rate DECIMAL(10,4) DEFAULT 1.0000, -- Points per dollar rate used
  
  -- Reference Information
  reference_id VARCHAR(255), -- POS transaction ID, campaign ID, etc.
  reference_type VARCHAR(100), -- 'pos_transaction', 'campaign', 'feedback', 'manual'
  
  -- Additional Details
  description TEXT,
  metadata JSONB DEFAULT '{}'::jsonb, -- Additional transaction data
  
  -- Expiration (for earned points)
  expires_at TIMESTAMP WITH TIME ZONE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'cancelled', 'failed')),
  
  -- Timestamps
  transaction_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_transactions_valid_points CHECK (points_amount != 0)
);

-- ============================================
-- 5. LOYALTY RULES ENGINE
-- ============================================
CREATE TABLE IF NOT EXISTS app.loyalty_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  loyalty_program_id UUID NOT NULL REFERENCES app.loyalty_programs(id) ON DELETE CASCADE,
  
  -- Rule Configuration
  rule_name VARCHAR(255) NOT NULL,
  rule_description TEXT,
  rule_type VARCHAR(100) NOT NULL CHECK (rule_type IN ('purchase', 'feedback', 'campaign', 'referral', 'birthday', 'anniversary')),
  
  -- Conditions
  min_purchase_amount DECIMAL(10,2) DEFAULT 0,
  min_points_required INTEGER DEFAULT 0,
  category_filter TEXT[], -- Product categories that qualify
  
  -- Rewards
  points_multiplier DECIMAL(3,2) DEFAULT 1.00, -- Bonus multiplier
  bonus_points INTEGER DEFAULT 0, -- Fixed bonus points
  max_bonus_per_transaction INTEGER DEFAULT 0,
  
  -- Validity
  is_active BOOLEAN NOT NULL DEFAULT true,
  valid_from TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  valid_until TIMESTAMP WITH TIME ZONE,
  
  -- Usage Limits
  max_uses_per_customer INTEGER DEFAULT 0, -- 0 = unlimited
  max_uses_total INTEGER DEFAULT 0, -- 0 = unlimited
  current_uses INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT loyalty_rules_positive_multiplier CHECK (points_multiplier >= 0),
  CONSTRAINT loyalty_rules_valid_dates CHECK (valid_until IS NULL OR valid_until > valid_from)
);

-- ============================================
-- 6. INDEXES FOR PERFORMANCE
-- ============================================

-- Customer Loyalty Balances Indexes
CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_customer_id ON app.customer_loyalty_balances(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_mobile ON app.customer_loyalty_balances(customer_mobile);
CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_org ON app.customer_loyalty_balances(organization_id);
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'customer_loyalty_balances' 
      AND column_name = 'loyalty_program_id'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_program ON app.customer_loyalty_balances(loyalty_program_id)';
  ELSE
    RAISE NOTICE 'loyalty_program_id column missing on app.customer_loyalty_balances; skipping idx_customer_loyalty_balances_program creation';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_current_points ON app.customer_loyalty_balances(current_points);
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'customer_loyalty_balances' 
      AND column_name = 'current_tier_id'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_tier ON app.customer_loyalty_balances(current_tier_id)';
  ELSE
    RAISE NOTICE 'current_tier_id column missing on app.customer_loyalty_balances; skipping idx_customer_loyalty_balances_tier creation';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_customer_loyalty_balances_last_purchase ON app.customer_loyalty_balances(last_purchase_at);

-- Loyalty Transactions Indexes
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_customer ON app.loyalty_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_balance ON app.loyalty_transactions(loyalty_balance_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_type ON app.loyalty_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_source ON app.loyalty_transactions(transaction_source);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_date ON app.loyalty_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_reference ON app.loyalty_transactions(reference_id, reference_type);

-- Loyalty Programs Indexes
CREATE INDEX IF NOT EXISTS idx_loyalty_programs_org ON app.loyalty_programs(organization_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_programs_active ON app.loyalty_programs(is_active);

-- Loyalty Tiers Indexes
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'loyalty_tiers' 
      AND column_name = 'loyalty_program_id'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_loyalty_tiers_program ON app.loyalty_tiers(loyalty_program_id)';
  ELSE
    RAISE NOTICE 'loyalty_program_id column missing on app.loyalty_tiers; skipping idx_loyalty_tiers_program creation';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_loyalty_tiers_level ON app.loyalty_tiers(tier_level);

-- Loyalty Rules Indexes
CREATE INDEX IF NOT EXISTS idx_loyalty_rules_org ON app.loyalty_rules(organization_id);
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'loyalty_rules' 
      AND column_name = 'loyalty_program_id'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_loyalty_rules_program ON app.loyalty_rules(loyalty_program_id)';
  ELSE
    RAISE NOTICE 'loyalty_program_id column missing on app.loyalty_rules; skipping idx_loyalty_rules_program creation';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_loyalty_rules_type ON app.loyalty_rules(rule_type);
CREATE INDEX IF NOT EXISTS idx_loyalty_rules_active ON app.loyalty_rules(is_active);

-- ============================================
-- 7. TRIGGERS FOR AUTO-UPDATE
-- ============================================

-- Function to update customer loyalty balance
CREATE OR REPLACE FUNCTION update_customer_loyalty_balance()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the loyalty balance record
  UPDATE app.customer_loyalty_balances
  SET 
    updated_at = NOW(),
    last_purchase_at = CASE 
      WHEN NEW.transaction_type = 'earn' AND NEW.purchase_amount_usd > 0 
      THEN NEW.transaction_date 
      ELSE last_purchase_at 
    END,
    last_points_earned_at = CASE 
      WHEN NEW.transaction_type = 'earn' 
      THEN NEW.transaction_date 
      ELSE last_points_earned_at 
    END,
    last_points_redeemed_at = CASE 
      WHEN NEW.transaction_type = 'redeem' 
      THEN NEW.transaction_date 
      ELSE last_points_redeemed_at 
    END,
    total_transactions = CASE 
      WHEN NEW.transaction_type = 'earn' AND NEW.purchase_amount_usd > 0 
      THEN total_transactions + 1 
      ELSE total_transactions 
    END,
    lifetime_spend_usd = CASE 
      WHEN NEW.transaction_type = 'earn' AND NEW.purchase_amount_usd > 0 
      THEN lifetime_spend_usd + NEW.purchase_amount_usd 
      ELSE lifetime_spend_usd 
    END,
    last_purchase_amount_usd = CASE 
      WHEN NEW.transaction_type = 'earn' AND NEW.purchase_amount_usd > 0 
      THEN NEW.purchase_amount_usd 
      ELSE last_purchase_amount_usd 
    END,
    average_purchase_usd = CASE 
      WHEN NEW.transaction_type = 'earn' AND NEW.purchase_amount_usd > 0 
      THEN (lifetime_spend_usd + NEW.purchase_amount_usd) / (total_transactions + 1)
      ELSE average_purchase_usd 
    END
  WHERE id = NEW.loyalty_balance_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update loyalty balance
DROP TRIGGER IF EXISTS trigger_update_loyalty_balance ON app.loyalty_transactions;

CREATE TRIGGER trigger_update_loyalty_balance
  AFTER INSERT ON app.loyalty_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_customer_loyalty_balance();

-- ============================================
-- 8. INITIAL DATA SETUP
-- ============================================

-- Create default loyalty program for existing organizations
INSERT INTO app.loyalty_programs (organization_id, program_name, program_description, points_per_dollar, dollar_per_point)
SELECT 
  id as organization_id,
  'Biz365 Loyalty Program' as program_name,
  'Default loyalty program for Biz365 customers' as program_description,
  1.0000 as points_per_dollar,
  0.0100 as dollar_per_point
FROM app.organizations
WHERE NOT EXISTS (
  SELECT 1 FROM app.loyalty_programs WHERE organization_id = organizations.id
);

-- Create default tiers for each loyalty program
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'loyalty_tiers' 
      AND column_name = 'loyalty_program_id'
  )
  AND EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'loyalty_tiers' 
      AND column_name = 'min_points'
  )
  AND EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'app' 
      AND table_name = 'loyalty_tiers' 
      AND column_name = 'bonus_multiplier'
  ) THEN
    INSERT INTO app.loyalty_tiers (loyalty_program_id, tier_name, tier_level, tier_color, min_points, bonus_multiplier, special_benefits)
    SELECT 
      lp.id as loyalty_program_id,
      tier_data.tier_name,
      tier_data.tier_level,
      tier_data.tier_color,
      tier_data.min_points,
      tier_data.bonus_multiplier,
      tier_data.special_benefits
    FROM app.loyalty_programs lp
    CROSS JOIN (
      VALUES 
        ('Bronze', 1, '#CD7F32', 0, 1.0, ARRAY['Welcome bonus', 'Basic rewards']),
        ('Silver', 2, '#C0C0C0', 1000, 1.2, ARRAY['20% bonus points', 'Priority support']),
        ('Gold', 3, '#FFD700', 5000, 1.5, ARRAY['50% bonus points', 'Exclusive offers', 'Free shipping']),
        ('VIP', 4, '#8B4513', 15000, 2.0, ARRAY['100% bonus points', 'Personal manager', 'Early access', 'Special events'])
    ) AS tier_data(tier_name, tier_level, tier_color, min_points, bonus_multiplier, special_benefits)
    WHERE NOT EXISTS (
      SELECT 1 FROM app.loyalty_tiers WHERE loyalty_program_id = lp.id
    );
  ELSE
    RAISE NOTICE 'loyalty_tiers table schema does not match expected structure; skipping default tier creation';
  END IF;
END $$;

-- ============================================
-- 9. COMMENTS FOR DOCUMENTATION
-- ============================================

COMMENT ON TABLE app.loyalty_programs IS 'Configuration for loyalty programs per organization';
COMMENT ON TABLE app.loyalty_tiers IS 'Tier definitions for loyalty programs';
COMMENT ON TABLE app.customer_loyalty_balances IS 'Customer loyalty balances with mobile number as unique key';
COMMENT ON TABLE app.loyalty_transactions IS 'Detailed history of all loyalty point transactions';
COMMENT ON TABLE app.loyalty_rules IS 'Rules engine for earning and redeeming loyalty points';

COMMENT ON COLUMN app.customer_loyalty_balances.customer_mobile IS 'Mobile number as unique identifier for loyalty tracking';
COMMENT ON COLUMN app.customer_loyalty_balances.current_points IS 'Available points for redemption';
COMMENT ON COLUMN app.customer_loyalty_balances.lifetime_points_earned IS 'Total points earned (never decreases)';
COMMENT ON COLUMN app.customer_loyalty_balances.lifetime_spend_usd IS 'Total spend in USD for loyalty calculations';
