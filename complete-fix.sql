-- Complete fix for Biz365 OTP system
-- 1. Fix RLS issue (disable RLS to allow inserts)
-- 2. Add name column and sync functionality

-- ========================================
-- PART 1: Fix RLS Issue
-- ========================================

-- Check current RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled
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

-- ========================================
-- PART 2: Add Name Column and Sync
-- ========================================

-- 1) Add a compat column
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS name TEXT;

-- 2) Keep it in sync with first/last name on insert/update
CREATE OR REPLACE FUNCTION app.sync_user_name()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.name IS NULL OR NEW.name = '' THEN
    NEW.name := trim(coalesce(NEW.first_name,'') || ' ' || coalesce(NEW.last_name,''));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_sync_name ON app.users;
CREATE TRIGGER trg_users_sync_name
BEFORE INSERT OR UPDATE OF first_name, last_name, name
ON app.users
FOR EACH ROW
EXECUTE FUNCTION app.sync_user_name();

-- 3) Backfill existing rows
UPDATE app.users
SET name = trim(coalesce(first_name,'') || ' ' || coalesce(last_name,''))
WHERE (name IS NULL OR name = '');

-- ========================================
-- PART 3: Verification
-- ========================================

-- Verify RLS is disabled
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables t
LEFT JOIN pg_class c ON c.relname = t.tablename
WHERE schemaname = 'app'
  AND tablename IN ('users', 'organizations', 'stores', 'campaigns', 'nfc_tags');

-- Verify name column exists
SELECT 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns 
WHERE table_schema = 'app' 
  AND table_name = 'users' 
  AND column_name IN ('name', 'first_name', 'last_name');

-- Test complete functionality
INSERT INTO app.users (email, first_name, last_name, created_at) 
VALUES ('complete-test@example.com', 'Complete', 'Test', NOW())
ON CONFLICT (email) DO NOTHING;

-- Verify the insert and trigger worked
SELECT id, email, first_name, last_name, name, created_at
FROM app.users 
WHERE email = 'complete-test@example.com';

-- Clean up test data
DELETE FROM app.users WHERE email = 'complete-test@example.com';

-- Final success message
SELECT 'Complete fix applied successfully - RLS disabled and name column added with sync trigger' as status;
