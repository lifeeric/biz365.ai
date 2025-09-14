-- Add name column and sync functionality for app.users
-- This ensures the name field is automatically populated from first_name + last_name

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

-- Verify the changes
SELECT 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns 
WHERE table_schema = 'app' 
  AND table_name = 'users' 
  AND column_name IN ('name', 'first_name', 'last_name');

-- Test the trigger with a sample insert
INSERT INTO app.users (email, first_name, last_name, created_at) 
VALUES ('trigger-test@example.com', 'Trigger', 'Test', NOW())
ON CONFLICT (email) DO NOTHING;

-- Verify the trigger worked
SELECT id, email, first_name, last_name, name 
FROM app.users 
WHERE email = 'trigger-test@example.com';

-- Clean up test data
DELETE FROM app.users WHERE email = 'trigger-test@example.com';

SELECT 'Name column and sync trigger added successfully' as status;
