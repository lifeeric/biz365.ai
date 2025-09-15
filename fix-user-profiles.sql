-- Fix existing user profiles by updating main users table with onboarding data
-- Run this SQL script in your database to update all users who have completed onboarding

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

-- Update users who have completed all 3 onboarding steps
WITH user_onboarding_data AS (
    SELECT 
        uos.user_id,
        MAX(CASE WHEN uos.step_name = 'step1_company_info' THEN uos.step_data->>'companyName' END) as company_name,
        MAX(CASE WHEN uos.step_name = 'step1_company_info' THEN uos.step_data->>'industry' END) as industry,
        MAX(CASE WHEN uos.step_name = 'step1_company_info' THEN uos.step_data->>'subIndustry' END) as sub_industry,
        MAX(CASE WHEN uos.step_name = 'step2_business_details' THEN uos.step_data->>'businessType' END) as business_type,
        MAX(CASE WHEN uos.step_name = 'step2_business_details' THEN uos.step_data->>'targetAudience' END) as target_audience,
        MAX(CASE WHEN uos.step_name = 'step3_additional_info' THEN uos.step_data->>'website' END) as website,
        (SELECT step_data->'socialMedia' FROM app.user_onboarding_steps WHERE user_id = uos.user_id AND step_name = 'step3_additional_info' AND completed = true LIMIT 1) as social_links,
        (SELECT step_data->'preferences' FROM app.user_onboarding_steps WHERE user_id = uos.user_id AND step_name = 'step3_additional_info' AND completed = true LIMIT 1) as notification_preferences,
        COUNT(uos.step_name) as completed_steps
    FROM app.user_onboarding_steps uos
    WHERE uos.completed = true
    GROUP BY uos.user_id
    HAVING COUNT(uos.step_name) = 3
)
UPDATE app.users 
SET 
    onboarding_completed = true,
    onboarding_step = 3,
    bio = CONCAT('Working in ', COALESCE(uod.industry, ''), ' - ', COALESCE(uod.sub_industry, '')),
    company = uod.company_name,
    job_title = CONCAT(COALESCE(uod.industry, ''), ' ', COALESCE(uod.sub_industry, '')),
    social_links = COALESCE(uod.social_links, '{}'),
    notification_preferences = COALESCE(uod.notification_preferences, '{"sms": false, "push": true, "email": true}'),
    updated_at = NOW()
FROM user_onboarding_data uod
WHERE app.users.id = uod.user_id
AND (app.users.onboarding_completed IS NULL OR app.users.onboarding_completed = false);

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
