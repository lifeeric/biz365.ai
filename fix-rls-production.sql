-- Fix RLS issue for Biz365 production database
-- This script disables RLS on app tables to allow the biz365_user role to insert/select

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

-- Disable RLS on all app tables
ALTER TABLE app.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.organizations DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.stores DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.campaigns DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.nfc_tags DISABLE ROW LEVEL SECURITY;

-- Verify RLS is disabled
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled,
  relrowsecurity as rls_enabled_alt
FROM pg_tables t
LEFT JOIN pg_class c ON c.relname = t.tablename
WHERE schemaname = 'app'
  AND tablename IN ('users', 'organizations', 'stores', 'campaigns', 'nfc_tags');

-- Test insert capability
INSERT INTO app.users (email, first_name, last_name, name, created_at) 
VALUES ('rls-test@example.com', 'RLS', 'Test', 'RLS Test User', NOW())
ON CONFLICT (email) DO NOTHING;

-- Verify insert worked
SELECT id, email, first_name, last_name, created_at 
FROM app.users 
WHERE email = 'rls-test@example.com';

-- Clean up test data
DELETE FROM app.users WHERE email = 'rls-test@example.com';

-- Show success message
SELECT 'RLS fix completed successfully - database inserts should now work' as status;
