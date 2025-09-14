-- Alternative fix: Add permissive policies instead of disabling RLS
-- This keeps RLS enabled but adds policies that allow biz365_user to work

-- Check current RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled,
  relrowsecurity as rls_enabled_alt
FROM pg_tables t
LEFT JOIN pg_class c ON c.relname = t.tablename
WHERE schemaname = 'app'
  AND tablename IN ('users', 'organizations', 'stores', 'campaigns', 'nfc_tags');

-- Create permissive policies for biz365_user role
-- Users table policies
CREATE POLICY IF NOT EXISTS users_all_for_app
ON app.users
FOR ALL
TO biz365_user
USING (true)
WITH CHECK (true);

-- Organizations table policies  
CREATE POLICY IF NOT EXISTS organizations_all_for_app
ON app.organizations
FOR ALL
TO biz365_user
USING (true)
WITH CHECK (true);

-- Stores table policies
CREATE POLICY IF NOT EXISTS stores_all_for_app
ON app.stores
FOR ALL
TO biz365_user
USING (true)
WITH CHECK (true);

-- Campaigns table policies
CREATE POLICY IF NOT EXISTS campaigns_all_for_app
ON app.campaigns
FOR ALL
TO biz365_user
USING (true)
WITH CHECK (true);

-- NFC Tags table policies
CREATE POLICY IF NOT EXISTS nfc_tags_all_for_app
ON app.nfc_tags
FOR ALL
TO biz365_user
USING (true)
WITH CHECK (true);

-- Verify policies were created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE schemaname = 'app'
  AND tablename IN ('users', 'organizations', 'stores', 'campaigns', 'nfc_tags');

-- Test insert capability
INSERT INTO app.users (email, first_name, last_name, name, created_at) 
VALUES ('policy-test@example.com', 'Policy', 'Test', 'Policy Test User', NOW())
ON CONFLICT (email) DO NOTHING;

-- Verify insert worked
SELECT id, email, first_name, last_name, created_at 
FROM app.users 
WHERE email = 'policy-test@example.com';

-- Clean up test data
DELETE FROM app.users WHERE email = 'policy-test@example.com';

-- Show success message
SELECT 'RLS policies created successfully - database inserts should now work' as status;
