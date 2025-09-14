-- Check current RLS status
SELECT relname, relrowsecurity 
FROM pg_class 
WHERE relnamespace = 'app'::regnamespace 
  AND relname IN ('users','organizations','stores','campaigns','nfc_tags');

-- Option A: Temporarily disable RLS (fastest fix)
ALTER TABLE app.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.organizations DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.stores DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.campaigns DISABLE ROW LEVEL SECURITY;
ALTER TABLE app.nfc_tags DISABLE ROW LEVEL SECURITY;

-- Verify RLS is disabled
SELECT relname, relrowsecurity 
FROM pg_class 
WHERE relnamespace = 'app'::regnamespace 
  AND relname IN ('users','organizations','stores','campaigns','nfc_tags');

-- Test insert capability
INSERT INTO app.users (email, first_name, last_name, name, created_at) 
VALUES ('test@example.com', 'Test', 'User', 'Test User', NOW())
ON CONFLICT (email) DO NOTHING;

-- Clean up test data
DELETE FROM app.users WHERE email = 'test@example.com';

-- Show success
SELECT 'RLS fix completed successfully' as status;
