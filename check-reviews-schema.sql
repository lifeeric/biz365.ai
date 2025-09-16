-- Check current reviews system schema
-- Run this to see what tables and functions already exist

-- Check if tables exist
SELECT 
    table_schema,
    table_name,
    table_type
FROM information_schema.tables 
WHERE table_schema = 'app' 
AND table_name IN ('establishments', 'reviews', 'review_responses', 'review_analytics')
ORDER BY table_name;

-- Check if functions exist
SELECT 
    routine_schema,
    routine_name,
    routine_type
FROM information_schema.routines 
WHERE routine_schema = 'app' 
AND routine_name IN ('calculate_review_sentiment', 'update_review_analytics')
ORDER BY routine_name;

-- Check if triggers exist
SELECT 
    trigger_schema,
    trigger_name,
    event_object_table,
    action_timing,
    event_manipulation
FROM information_schema.triggers 
WHERE trigger_schema = 'app' 
AND trigger_name IN ('trigger_reviews_sentiment', 'trigger_reviews_analytics')
ORDER BY trigger_name;

-- Check table structures
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'establishments'
ORDER BY ordinal_position;

SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'reviews'
ORDER BY ordinal_position;

-- Check permissions for biz365_user
SELECT 
    table_schema,
    table_name,
    privilege_type
FROM information_schema.table_privileges 
WHERE grantee = 'biz365_user' 
AND table_schema = 'app'
AND table_name IN ('establishments', 'reviews', 'review_responses', 'review_analytics')
ORDER BY table_name, privilege_type;

-- Check function permissions for biz365_user
SELECT 
    routine_schema,
    routine_name,
    privilege_type
FROM information_schema.routine_privileges 
WHERE grantee = 'biz365_user' 
AND routine_schema = 'app'
AND routine_name IN ('calculate_review_sentiment', 'update_review_analytics')
ORDER BY routine_name, privilege_type;
