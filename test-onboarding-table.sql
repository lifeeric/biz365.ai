-- Test the user_onboarding_steps table
-- This will verify the table works and add sample data

-- 1. Check table structure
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

-- 2. Check current data count
SELECT 'Current Data Count:' as info;
SELECT COUNT(*) as total_records FROM app.user_onboarding_steps;

-- 3. Add sample data for testing (if no data exists)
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
    'step1_company_info',
    false,
    '{"route": "/onboarding/step1", "companyName": "Test Company", "industry": "Technology", "completed": false}',
    NOW(),
    NOW()
FROM app.users u 
WHERE u.email = 'admin@biz365.ai'
AND NOT EXISTS (
    SELECT 1 FROM app.user_onboarding_steps uos 
    WHERE uos.user_id = u.id AND uos.step_name = 'step1_company_info'
);

-- 4. Show the data we just added
SELECT 'Sample Data Added:' as info;
SELECT 
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at
FROM app.user_onboarding_steps uos
JOIN app.users u ON u.id = uos.user_id
ORDER BY u.email, uos.created_at;
