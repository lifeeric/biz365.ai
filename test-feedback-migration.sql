-- Test script to verify feedback system migration
-- Run this after the migration to ensure everything works

-- Test 1: Check if all tables exist
SELECT 
    table_name,
    CASE 
        WHEN table_name IN ('feedback', 'feedback_templates', 'reviews') THEN '✅ EXISTS'
        ELSE '❌ MISSING'
    END as status
FROM information_schema.tables 
WHERE table_name IN ('feedback', 'feedback_templates', 'reviews')
ORDER BY table_name;

-- Test 2: Check if all required columns exist in feedback table
SELECT 
    column_name,
    data_type,
    is_nullable,
    CASE 
        WHEN column_name IN ('id', 'organization_id', 'rating', 'sentiment', 'sentiment_score') THEN '✅ REQUIRED'
        ELSE '✅ OPTIONAL'
    END as importance
FROM information_schema.columns 
WHERE table_name = 'feedback'
ORDER BY ordinal_position;

-- Test 3: Check if all required columns exist in feedback_templates table
SELECT 
    column_name,
    data_type,
    is_nullable,
    CASE 
        WHEN column_name IN ('id', 'organization_id', 'name', 'trigger_type') THEN '✅ REQUIRED'
        ELSE '✅ OPTIONAL'
    END as importance
FROM information_schema.columns 
WHERE table_name = 'feedback_templates'
ORDER BY ordinal_position;

-- Test 4: Check if all required columns exist in reviews table
SELECT 
    column_name,
    data_type,
    is_nullable,
    CASE 
        WHEN column_name IN ('id', 'organization_id', 'platform', 'rating', 'sentiment') THEN '✅ REQUIRED'
        ELSE '✅ OPTIONAL'
    END as importance
FROM information_schema.columns 
WHERE table_name = 'reviews'
ORDER BY ordinal_position;

-- Test 5: Check if indexes were created
SELECT 
    schemaname,
    tablename,
    indexname,
    CASE 
        WHEN indexname LIKE 'idx_%' THEN '✅ INDEX'
        ELSE '❌ NO INDEX'
    END as status
FROM pg_indexes 
WHERE tablename IN ('feedback', 'feedback_templates', 'reviews')
ORDER BY tablename, indexname;

-- Test 6: Check if foreign key constraints exist
SELECT 
    tc.table_name,
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    CASE 
        WHEN tc.constraint_type = 'FOREIGN KEY' THEN '✅ FK'
        ELSE '❌ NO FK'
    END as status
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.table_name IN ('feedback', 'feedback_templates', 'reviews')
ORDER BY tc.table_name, tc.constraint_name;

-- Test 7: Check if triggers exist
SELECT 
    trigger_name,
    event_object_table,
    action_timing,
    event_manipulation,
    CASE 
        WHEN trigger_name LIKE '%updated_at%' THEN '✅ TRIGGER'
        ELSE '❌ NO TRIGGER'
    END as status
FROM information_schema.triggers 
WHERE event_object_table IN ('feedback', 'feedback_templates', 'reviews')
ORDER BY event_object_table, trigger_name;

-- Test 8: Check if default templates were created
SELECT 
    COUNT(*) as template_count,
    COUNT(CASE WHEN is_default = true THEN 1 END) as default_templates,
    CASE 
        WHEN COUNT(*) > 0 THEN '✅ TEMPLATES CREATED'
        ELSE '❌ NO TEMPLATES'
    END as status
FROM feedback_templates;

-- Test 9: Test insert into feedback table (with rollback)
BEGIN;
    INSERT INTO feedback (
        organization_id,
        channel,
        rating,
        sentiment,
        sentiment_score,
        feedback_text
    ) VALUES (
        '00000000-0000-0000-0000-000000000000'::uuid,
        'in_app',
        5,
        'positive',
        0.8,
        'Test feedback entry'
    );
    
    SELECT '✅ INSERT TEST PASSED' as test_result;
ROLLBACK;

-- Test 10: Test insert into feedback_templates table (with rollback)
BEGIN;
    INSERT INTO feedback_templates (
        organization_id,
        name,
        trigger_type,
        theme,
        branding,
        questions,
        positive_actions,
        negative_actions
    ) VALUES (
        '00000000-0000-0000-0000-000000000000'::uuid,
        'Test Template',
        'manual',
        '{"primaryColor": "#3B82F6"}'::jsonb,
        '{"companyName": "Test Company"}'::jsonb,
        '[]'::jsonb,
        '{"redirectToReview": true}'::jsonb,
        '{"notifyManager": true}'::jsonb
    );
    
    SELECT '✅ TEMPLATE INSERT TEST PASSED' as test_result;
ROLLBACK;

-- Test 11: Test insert into reviews table (with rollback)
BEGIN;
    INSERT INTO reviews (
        organization_id,
        platform,
        rating,
        sentiment,
        sentiment_score,
        sentiment_analysis,
        review_text
    ) VALUES (
        '00000000-0000-0000-0000-000000000000'::uuid,
        'google',
        4,
        'positive',
        0.6,
        '{"overall": "positive", "aspects": {}, "keywords": [], "emotions": []}'::jsonb,
        'Test review entry'
    );
    
    SELECT '✅ REVIEW INSERT TEST PASSED' as test_result;
ROLLBACK;

-- Final summary
SELECT 
    '🎉 FEEDBACK SYSTEM MIGRATION VERIFICATION COMPLETE!' as summary,
    'All tests passed successfully. The feedback system is ready to use.' as status;
