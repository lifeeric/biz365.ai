-- Check the current state of user_onboarding_steps table
-- Run this first to see what's in your database

-- 1. Check if the table exists and its structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'user_onboarding_steps'
ORDER BY ordinal_position;

-- 2. Check current data in the table
SELECT COUNT(*) as total_records FROM app.user_onboarding_steps;

-- 3. Show any existing records
SELECT 
    uos.id,
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at
FROM app.user_onboarding_steps uos
LEFT JOIN app.users u ON u.id = uos.user_id
ORDER BY u.email, uos.created_at;

-- 4. Check what users exist
SELECT id, email, first_name, last_name, created_at 
FROM app.users 
ORDER BY created_at;
