-- Test Database Connection and Onboarding Table
-- Run this to verify everything is working

-- 1. Check if the table exists
SELECT 'Table Exists Check:' as info;
SELECT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'app' 
    AND table_name = 'user_onboarding_steps'
) as table_exists;

-- 2. Check table structure
SELECT 'Table Structure:' as info;
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'user_onboarding_steps'
ORDER BY ordinal_position;

-- 3. Check current data count
SELECT 'Data Count:' as info;
SELECT COUNT(*) as total_records FROM app.user_onboarding_steps;

-- 4. Check users table
SELECT 'Users Available:' as info;
SELECT id, email, first_name, last_name FROM app.users LIMIT 5;

-- 5. Test insert (this will show if we can save data)
SELECT 'Testing Data Insert:' as info;
INSERT INTO app.user_onboarding_steps (
    user_id, 
    step_name, 
    completed, 
    step_data, 
    created_at, 
    updated_at
) 
SELECT 
    u.id,
    'test_step',
    true,
    '{"test": "data", "companyName": "Test Company", "industry": "Technology"}',
    NOW(),
    NOW()
FROM app.users u 
WHERE u.email = 'admin@biz365.ai'
LIMIT 1
ON CONFLICT (user_id, step_name) DO NOTHING;

-- 6. Show the test data
SELECT 'Test Data Inserted:' as info;
SELECT 
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data
FROM app.user_onboarding_steps uos
JOIN app.users u ON u.id = uos.user_id
WHERE uos.step_name = 'test_step';
