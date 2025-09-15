-- Check onboarding data in database
SELECT 
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at,
    uos.updated_at
FROM app.user_onboarding_steps uos
JOIN app.users u ON uos.user_id = u.id
ORDER BY u.email, uos.created_at;
