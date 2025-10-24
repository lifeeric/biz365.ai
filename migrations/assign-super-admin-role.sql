-- Super Admin Role Assignment
-- This migration assigns super_admin role to specific users for platform administration

-- =====================================================
-- STEP 1: Check current user roles
-- =====================================================
SELECT 
  email, 
  role, 
  is_active, 
  created_at
FROM app.users
WHERE email IN ('dev@biz365.ai', 'admin@biz365.ai', 'biz365.ai@gmail.com')
ORDER BY created_at;

-- =====================================================
-- STEP 2: Assign super_admin role to specific users
-- =====================================================

-- Option A: Update existing user to super_admin
UPDATE app.users 
SET 
  role = 'super_admin',
  updated_at = NOW()
WHERE email = 'dev@biz365.ai'  -- Change this to your email
  AND deleted_at IS NULL;

-- Option B: Assign super_admin to multiple users
UPDATE app.users 
SET 
  role = 'super_admin',
  updated_at = NOW()
WHERE email IN ('dev@biz365.ai', 'admin@biz365.ai')
  AND deleted_at IS NULL;

-- =====================================================
-- STEP 3: Create new super admin user (if needed)
-- =====================================================

-- Use this if you need to create a brand new super admin account
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.table_constraints tc
             JOIN information_schema.constraint_column_usage ccu
               ON tc.constraint_name = ccu.constraint_name
             WHERE tc.table_schema = 'app'
               AND tc.table_name = 'users'
               AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE')
               AND ccu.column_name = 'email') THEN
    INSERT INTO app.users (
      email,
      role,
      is_active,
      email_verified,
      first_name,
      last_name,
      created_at,
      updated_at
    ) VALUES (
      'superadmin@biz365.ai',
      'super_admin',
      true,
      true,
      'Super',
      'Admin',
      NOW(),
      NOW()
    )
    ON CONFLICT (email) DO UPDATE
    SET 
      role = 'super_admin',
      is_active = true,
      updated_at = NOW();
  ELSE
    INSERT INTO app.users (
      email,
      role,
      is_active,
      email_verified,
      first_name,
      last_name,
      created_at,
      updated_at
    )
    VALUES (
      'superadmin@biz365.ai',
      'super_admin',
      true,
      true,
      'Super',
      'Admin',
      NOW(),
      NOW()
    )
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- =====================================================
-- STEP 4: Verify super admin assignment
-- =====================================================

SELECT 
  id,
  email,
  first_name,
  last_name,
  role,
  is_active,
  email_verified,
  organization_id,
  created_at
FROM app.users
WHERE role = 'super_admin'
  AND deleted_at IS NULL
ORDER BY created_at DESC;

-- =====================================================
-- STEP 5: Check available roles in the system
-- =====================================================

SELECT 
  role,
  COUNT(*) as user_count,
  COUNT(CASE WHEN is_active = true THEN 1 END) as active_count
FROM app.users
WHERE deleted_at IS NULL
GROUP BY role
ORDER BY user_count DESC;

-- =====================================================
-- NOTES:
-- =====================================================

-- Super Admin Privileges:
-- - Can view ALL organizations
-- - Can see all users across organizations
-- - Can view all customers across organizations
-- - Can access platform-wide statistics
-- - Can activate/deactivate organizations

-- Regular Admin/Owner:
-- - Can only view THEIR organization's data
-- - Scoped by organization_id
-- - Cannot see other organizations

-- User Roles Hierarchy:
-- 1. super_admin - Platform administrator (Biz365 team)
-- 2. owner - Organization owner (can manage everything in their org)
-- 3. admin - Organization admin (can manage most things in their org)
-- 4. user - Regular organization user (limited permissions)
-- 5. customer - End customer (read-only access to their own data)




