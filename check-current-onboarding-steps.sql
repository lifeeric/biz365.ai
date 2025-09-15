-- Check current onboarding steps in your database
-- Run this to see what's currently in the user_onboarding_steps table

-- 1. Check table structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'user_onboarding_steps'
ORDER BY ordinal_position;

-- 2. Check current data count
SELECT COUNT(*) as total_records FROM app.user_onboarding_steps;

-- 3. Show all existing onboarding steps
SELECT 
    uos.id,
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at,
    uos.updated_at
FROM app.user_onboarding_steps uos
LEFT JOIN app.users u ON u.id = uos.user_id
ORDER BY u.email, uos.created_at;

-- 4. Check what users exist
SELECT id, email, first_name, last_name, created_at 
FROM app.users 
ORDER BY created_at;

-- 5. Check if there are any onboarding steps for specific users
SELECT 
    u.email,
    COUNT(uos.id) as step_count,
    STRING_AGG(uos.step_name, ', ') as steps
FROM app.users u
LEFT JOIN app.user_onboarding_steps uos ON u.id = uos.user_id
GROUP BY u.email
ORDER BY u.email;
