-- Final fix for user profiles - Simple and reliable approach
-- This script updates users who completed onboarding but don't have profile data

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

-- Update users using a simple approach - one user at a time
-- This avoids all the JSONB MAX() issues

-- Get step 1 data (company info)
WITH step1_data AS (
    SELECT 
        user_id,
        step_data->>'companyName' as company_name,
        step_data->>'industry' as industry,
        step_data->>'subIndustry' as sub_industry
    FROM app.user_onboarding_steps 
    WHERE step_name = 'step1_company_info' AND completed = true
),
step2_data AS (
    SELECT 
        user_id,
        step_data->>'businessType' as business_type,
        step_data->>'targetAudience' as target_audience
    FROM app.user_onboarding_steps 
    WHERE step_name = 'step2_business_details' AND completed = true
),
step3_data AS (
    SELECT 
        user_id,
        step_data->>'website' as website,
        step_data->'socialMedia' as social_links,
        step_data->'preferences' as notification_preferences
    FROM app.user_onboarding_steps 
    WHERE step_name = 'step3_additional_info' AND completed = true
),
user_data AS (
    SELECT 
        u.id,
        u.email,
        s1.company_name,
        s1.industry,
        s1.sub_industry,
        s2.business_type,
        s2.target_audience,
        s3.website,
        s3.social_links,
        s3.notification_preferences
    FROM app.users u
    JOIN step1_data s1 ON u.id = s1.user_id
    JOIN step2_data s2 ON u.id = s2.user_id
    JOIN step3_data s3 ON u.id = s3.user_id
    WHERE u.onboarding_completed IS NULL OR u.onboarding_completed = false
)
UPDATE app.users 
SET 
    onboarding_completed = true,
    onboarding_step = 3,
    bio = CONCAT('Working in ', COALESCE(ud.industry, ''), ' - ', COALESCE(ud.sub_industry, '')),
    company = ud.company_name,
    job_title = CONCAT(COALESCE(ud.industry, ''), ' ', COALESCE(ud.sub_industry, '')),
    social_links = COALESCE(ud.social_links, '{}'::jsonb),
    notification_preferences = COALESCE(ud.notification_preferences, '{"sms": false, "push": true, "email": true}'::jsonb),
    updated_at = NOW()
FROM user_data ud
WHERE app.users.id = ud.id;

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
