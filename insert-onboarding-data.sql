-- Insert onboarding steps data into user_onboarding_steps table
-- This will populate the table with your 3-step onboarding process

-- First, let's insert onboarding steps for the admin user (admin@biz365.ai)
-- Replace the email with the actual user you want to add onboarding steps for

INSERT INTO app.user_onboarding_steps (
    user_id, 
    step_name, 
    completed, 
    step_data, 
    created_at, 
    updated_at
) VALUES 
-- Step 1: Company Information
(
    (SELECT id FROM app.users WHERE email = 'admin@biz365.ai' LIMIT 1),
    'step1_company_info',
    true,
    '{"route": "/onboarding/step1", "companyName": "Biz365", "industry": "Technology", "completed": true}',
    NOW(),
    NOW()
),
-- Step 2: Business Details  
(
    (SELECT id FROM app.users WHERE email = 'admin@biz365.ai' LIMIT 1),
    'step2_business_details',
    false,
    '{"route": "/onboarding/step2", "businessType": "SaaS", "teamSize": "10-50", "completed": false}',
    NOW(),
    NOW()
),
-- Step 3: Additional Information
(
    (SELECT id FROM app.users WHERE email = 'admin@biz365.ai' LIMIT 1),
    'step3_additional_info',
    false,
    '{"route": "/onboarding/step3", "preferences": {"notifications": true, "emailUpdates": true}, "completed": false}',
    NOW(),
    NOW()
);

-- Verify the data was inserted
SELECT 
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at
FROM app.user_onboarding_steps uos
JOIN app.users u ON u.id = uos.user_id
WHERE u.email = 'admin@biz365.ai'
ORDER BY uos.created_at;
