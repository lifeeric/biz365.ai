-- Robust fix for user profiles - Update existing users who completed onboarding
-- This script handles JSONB columns properly

-- First, let's see which users need to be updated
SELECT 
    u.id,
    u.email,
    u.onboarding_completed,
    u.onboarding_step,
    u.bio,
    u.company,
    u.job_title,
    COUNT(uos.step_name) as completed_steps
FROM app.users u
LEFT JOIN app.user_onboarding_steps uos ON u.id = uos.user_id AND uos.completed = true
GROUP BY u.id, u.email, u.onboarding_completed, u.onboarding_step, u.bio, u.company, u.job_title
HAVING COUNT(uos.step_name) = 3 AND (u.onboarding_completed IS NULL OR u.onboarding_completed = false)
ORDER BY u.email;

-- Update users using a different approach that handles JSONB properly
DO $$
DECLARE
    user_record RECORD;
    step1_data JSONB;
    step2_data JSONB;
    step3_data JSONB;
    bio_text TEXT;
    company_text TEXT;
    job_title_text TEXT;
    social_links_json JSONB;
    notification_prefs_json JSONB;
BEGIN
    -- Loop through users who have completed all 3 steps but don't have onboarding_completed = true
    FOR user_record IN 
        SELECT DISTINCT u.id, u.email
        FROM app.users u
        JOIN app.user_onboarding_steps uos ON u.id = uos.user_id
        WHERE uos.completed = true
        AND (u.onboarding_completed IS NULL OR u.onboarding_completed = false)
        GROUP BY u.id, u.email
        HAVING COUNT(DISTINCT uos.step_name) = 3
    LOOP
        -- Get step data for this user
        SELECT step_data INTO step1_data 
        FROM app.user_onboarding_steps 
        WHERE user_id = user_record.id AND step_name = 'step1_company_info' AND completed = true;
        
        SELECT step_data INTO step2_data 
        FROM app.user_onboarding_steps 
        WHERE user_id = user_record.id AND step_name = 'step2_business_details' AND completed = true;
        
        SELECT step_data INTO step3_data 
        FROM app.user_onboarding_steps 
        WHERE user_id = user_record.id AND step_name = 'step3_additional_info' AND completed = true;
        
        -- Extract and format data
        company_text := COALESCE(step1_data->>'companyName', '');
        bio_text := CONCAT('Working in ', COALESCE(step1_data->>'industry', ''), ' - ', COALESCE(step1_data->>'subIndustry', ''));
        job_title_text := CONCAT(COALESCE(step1_data->>'industry', ''), ' ', COALESCE(step1_data->>'subIndustry', ''));
        
        -- Handle JSONB columns
        social_links_json := COALESCE(step3_data->'socialMedia', '{}'::jsonb);
        notification_prefs_json := COALESCE(step3_data->'preferences', '{"sms": false, "push": true, "email": true}'::jsonb);
        
        -- Update the user record
        UPDATE app.users 
        SET 
            onboarding_completed = true,
            onboarding_step = 3,
            bio = bio_text,
            company = company_text,
            job_title = job_title_text,
            social_links = social_links_json,
            notification_preferences = notification_prefs_json,
            updated_at = NOW()
        WHERE id = user_record.id;
        
        RAISE NOTICE 'Updated user % (%)', user_record.email, user_record.id;
    END LOOP;
END $$;

-- Show the updated results
SELECT 
    u.id,
    u.email,
    u.onboarding_completed,
    u.onboarding_step,
    u.bio,
    u.company,
    u.job_title,
    u.social_links,
    u.notification_preferences,
    u.updated_at
FROM app.users u
WHERE u.onboarding_completed = true
ORDER BY u.email;
