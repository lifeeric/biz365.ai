-- =========================================
-- INSERT BILLING DATA
-- =========================================
-- Run this AFTER creating the tables

-- Insert default billing plans
INSERT INTO app.billing_plans (name, description, price_monthly, price_yearly, max_users, max_nfc_tags, max_customers, features) VALUES
('Free Trial', '14-day free trial with full features', 0, 0, 1, 10, 100, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "email"}'),
('Starter', 'Perfect for small businesses', 29, 290, 2, 50, 500, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "email", "api_access": true}'),
('Professional', 'For growing businesses', 79, 790, 5, 200, 2000, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "priority", "api_access": true, "custom_branding": true}'),
('Enterprise', 'For large organizations', 199, 1990, 25, 1000, 10000, '{"nfc_tags": true, "customers": true, "analytics": true, "support": "dedicated", "api_access": true, "custom_branding": true, "sso": true, "advanced_analytics": true}')
ON CONFLICT (name) DO NOTHING;

-- Verify data was inserted
SELECT 'Billing plans inserted successfully!' as status;
SELECT name, price_monthly, price_yearly, max_users, max_nfc_tags FROM app.billing_plans;
