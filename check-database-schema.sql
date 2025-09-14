-- Check what schemas and tables exist in your database
-- Run this to see the current state

-- Check all schemas
SELECT schema_name 
FROM information_schema.schemata 
ORDER BY schema_name;

-- Check all tables in app schema
SELECT 
    table_schema,
    table_name,
    table_type
FROM information_schema.tables 
WHERE table_schema = 'app'
ORDER BY table_name;

-- Check all tables in public schema
SELECT 
    table_schema,
    table_name,
    table_type
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;

-- Check if users table exists anywhere
SELECT 
    table_schema,
    table_name,
    table_type
FROM information_schema.tables 
WHERE table_name LIKE '%user%'
ORDER BY table_schema, table_name;

-- Check current user and permissions
SELECT current_user, current_database(), current_schema();
