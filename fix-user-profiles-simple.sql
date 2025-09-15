-- Simple fix for user profiles - Update existing users who completed onboarding
-- This script will update the main app.users table with data from app.user_onboarding_steps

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

-- Update each user individually (simpler approach)
-- Replace 'USER_ID_HERE' with the actual user ID from the query above

-- Example for user with ID '59f9e946-e31a-4c81-9032-61eeb17fde08':
UPDATE app.users 
SET 
    onboarding_completed = true,
    onboarding_step = 3,
    bio = 'Working in food - Sweet Shop',
    company = 'falana dhikana',
    job_title = 'food Sweet Shop',
    social_links = '{}',
    notification_preferences = '{"sms": false, "push": true, "email": true}',
    updated_at = NOW()
WHERE id = '59f9e946-e31a-4c81-9032-61eeb17fde08';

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
