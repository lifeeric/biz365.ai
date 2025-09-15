-- Super simple fix - Update one specific user
-- Replace the user ID below with the actual user ID you want to update

-- First, find the user ID you want to update
SELECT 
    u.id,
    u.email,
    u.onboarding_completed,
    COUNT(uos.step_name) as completed_steps
FROM app.users u
LEFT JOIN app.user_onboarding_steps uos ON u.id = uos.user_id AND uos.completed = true
GROUP BY u.id, u.email, u.onboarding_completed
HAVING COUNT(uos.step_name) = 3 AND (u.onboarding_completed IS NULL OR u.onboarding_completed = false)
ORDER BY u.email;

-- Update a specific user (replace 'USER_ID_HERE' with actual ID)
UPDATE app.users 
SET 
    onboarding_completed = true,
    onboarding_step = 3,
    bio = 'Working in food - Sweet Shop',
    company = 'falana dhikana',
    job_title = 'food Sweet Shop',
    social_links = '{}'::jsonb,
    notification_preferences = '{"sms": false, "push": true, "email": true}'::jsonb,
    updated_at = NOW()
WHERE id = '59f9e946-e31a-4c81-9032-61eeb17fde08';

-- Check the result
SELECT 
    id,
    email,
    onboarding_completed,
    onboarding_step,
    bio,
    company,
    job_title,
    social_links,
    notification_preferences
FROM app.users 
WHERE id = '59f9e946-e31a-4c81-9032-61eeb17fde08';
