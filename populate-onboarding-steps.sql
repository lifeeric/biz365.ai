-- Populate user_onboarding_steps table with YOUR ACTUAL onboarding steps
-- This matches your frontend onboarding flow: /onboarding/step1, /onboarding/step2, /onboarding/step3

-- Create onboarding steps for existing users
-- Step 1: Company Information (/onboarding/step1)
INSERT INTO app.user_onboarding_steps (
    user_id, 
    step_name, 
    completed, 
    step_data, 
    created_at, 
    updated_at
) VALUES (
    (SELECT id FROM app.users WHERE email = 'admin@biz365.ai' LIMIT 1),
    'step1_company_info',
    true,
    '{"route": "/onboarding/step1", "companyName": "Biz365", "industry": "Technology", "completed": true}',
    NOW(),
    NOW()
);

-- Step 2: Business Details (/onboarding/step2)
INSERT INTO app.user_onboarding_steps (
    user_id, 
    step_name, 
    completed, 
    step_data, 
    created_at, 
    updated_at
) VALUES (
    (SELECT id FROM app.users WHERE email = 'admin@biz365.ai' LIMIT 1),
    'step2_business_details',
    true,
    '{"route": "/onboarding/step2", "businessType": "SaaS", "teamSize": "10-50", "completed": true}',
    NOW(),
    NOW()
);

-- Step 3: Additional Information (/onboarding/step3)
INSERT INTO app.user_onboarding_steps (
    user_id, 
    step_name, 
    completed, 
    step_data, 
    created_at, 
    updated_at
) VALUES (
    (SELECT id FROM app.users WHERE email = 'admin@biz365.ai' LIMIT 1),
    'step3_additional_info',
    true,
    '{"route": "/onboarding/step3", "preferences": {"notifications": true, "emailUpdates": true}, "completed": true}',
    NOW(),
    NOW()
);

-- Alternative: Create onboarding steps for ALL existing users
-- Uncomment this section if you want to create onboarding steps for all users

/*
-- Create onboarding steps for ALL existing users (YOUR 3-STEP ONBOARDING)
DO $$
DECLARE
    user_record RECORD;
    step_names TEXT[] := ARRAY['step1_company_info', 'step2_business_details', 'step3_additional_info'];
    step_name TEXT;
BEGIN
    -- Loop through all users
    FOR user_record IN SELECT id, email FROM app.users LOOP
        -- Create onboarding steps for each user
        FOREACH step_name IN ARRAY step_names LOOP
            INSERT INTO app.user_onboarding_steps (
                user_id, 
                step_name, 
                completed, 
                step_data, 
                created_at, 
                updated_at
            ) VALUES (
                user_record.id,
                step_name,
                CASE 
                    WHEN step_name = 'step1_company_info' THEN true
                    ELSE false 
                END,
                CASE 
                    WHEN step_name = 'step1_company_info' THEN '{"route": "/onboarding/step1", "completed": true}'
                    WHEN step_name = 'step2_business_details' THEN '{"route": "/onboarding/step2", "completed": false}'
                    WHEN step_name = 'step3_additional_info' THEN '{"route": "/onboarding/step3", "completed": false}'
                END,
                NOW(),
                NOW()
            );
        END LOOP;
    END LOOP;
END $$;
*/

-- Query to check the results
SELECT 
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at
FROM app.user_onboarding_steps uos
JOIN app.users u ON u.id = uos.user_id
ORDER BY u.email, uos.created_at;
