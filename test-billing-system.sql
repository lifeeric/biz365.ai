-- =========================================
-- STEP 3: TEST THE BILLING SYSTEM
-- =========================================
-- Run this LAST to verify everything works

-- 1. Check billing plans
SELECT 'Billing plans created:' as info;
SELECT name, price_monthly, price_yearly, max_users, max_nfc_tags FROM app.billing_plans;

-- 2. Check subscriptions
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

-- 3. Test subscription status function
SELECT 'Testing subscription status function:' as info;
SELECT * FROM app.check_subscription_status(
  (SELECT id FROM app.organizations LIMIT 1)
);

-- 4. Check table structure
SELECT 'Table structure verification:' as info;
SELECT 
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'app' 
AND table_name IN ('billing_plans', 'subscriptions', 'billing_invoices', 'billing_payments', 'usage_tracking')
ORDER BY table_name, ordinal_position;
