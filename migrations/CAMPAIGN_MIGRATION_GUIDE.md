# Campaign System Migration Guide

## Overview
The campaign system has been split into 4 manageable parts for safer deployment. Each part builds upon the previous one and must be executed in sequence.

## Migration Files
- `016a_campaign_system_part1_core_tables.sql` - Core tables and basic structure
- `016b_campaign_system_part2_functions_triggers.sql` - Functions, triggers, and indexes
- `016c_campaign_system_part3_foreign_keys.sql` - Foreign key constraints
- `016d_campaign_system_part4_initial_data.sql` - Initial data and comments

## Execution Order
**⚠️ IMPORTANT: Execute these migrations in the exact order listed below!**

### Step 1: Execute Part 1
```sql
-- Run this file first
\i backend/migrations/016a_campaign_system_part1_core_tables.sql
```

**What it does:**
- Creates all 9 campaign system tables
- Sets up basic table structure without constraints
- Includes safe DROP statements for existing tables

### Step 2: Execute Part 2
```sql
-- Run this file second
\i backend/migrations/016b_campaign_system_part2_functions_triggers.sql
```

**What it does:**
- Creates all necessary functions (campaign ID generation, link codes, etc.)
- Sets up triggers for automatic updates
- Creates performance indexes

### Step 3: Execute Part 3
```sql
-- Run this file third
\i backend/migrations/016c_campaign_system_part3_foreign_keys.sql
```

**What it does:**
- Adds all foreign key constraints
- Adds data validation constraints
- Ensures referential integrity

### Step 4: Execute Part 4
```sql
-- Run this file last
\i backend/migrations/016d_campaign_system_part4_initial_data.sql
```

**What it does:**
- Initializes default customer segments
- Sets up initial user credits
- Adds comprehensive table and column comments
- Provides success confirmation

## Verification Steps

After executing all 4 parts, verify the migration was successful:

### 1. Check Tables Exist
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE 'campaign%' 
OR table_name IN ('customer_segments', 'user_credits', 'credit_transactions')
ORDER BY table_name;
```

### 2. Check Functions Exist
```sql
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('generate_campaign_id', 'generate_link_code', 'calculate_sms_credits')
ORDER BY routine_name;
```

### 3. Check Indexes Exist
```sql
SELECT indexname 
FROM pg_indexes 
WHERE schemaname = 'public' 
AND indexname LIKE 'idx_campaign%'
ORDER BY indexname;
```

### 4. Check Initial Data
```sql
-- Check customer segments were created
SELECT COUNT(*) as segment_count FROM customer_segments;

-- Check user credits were initialized
SELECT COUNT(*) as credit_count FROM user_credits;

-- Check default credit allocation
SELECT sms_credits, email_credits, whatsapp_credits 
FROM user_credits 
LIMIT 1;
```

## Rollback Instructions

If you need to rollback the migration:

```sql
-- Drop all campaign system tables (in reverse dependency order)
DROP TABLE IF EXISTS admin_campaign_management CASCADE;
DROP TABLE IF EXISTS campaign_performance CASCADE;
DROP TABLE IF EXISTS campaign_links CASCADE;
DROP TABLE IF EXISTS credit_transactions CASCADE;
DROP TABLE IF EXISTS user_credits CASCADE;
DROP TABLE IF EXISTS campaign_templates CASCADE;
DROP TABLE IF EXISTS campaign_events CASCADE;
DROP TABLE IF EXISTS customer_segments CASCADE;
DROP TABLE IF EXISTS campaigns CASCADE;

-- Drop functions
DROP FUNCTION IF EXISTS generate_campaign_id();
DROP FUNCTION IF EXISTS generate_link_code();
DROP FUNCTION IF EXISTS update_updated_at_column();
DROP FUNCTION IF EXISTS calculate_sms_credits(TEXT);
```

## Troubleshooting

### Common Issues:

1. **Foreign Key Constraint Errors**
   - Ensure Part 1 and Part 2 are executed successfully before Part 3
   - Check that users and organizations tables exist

2. **Function Creation Errors**
   - Ensure PostgreSQL version supports the syntax used
   - Check for existing functions with the same name

3. **Index Creation Errors**
   - Ensure tables exist before creating indexes
   - Check for existing indexes with the same name

4. **Initial Data Errors**
   - Ensure organizations and users tables have data
   - Check for existing data conflicts

5. **Null organization_id Error (Part 4)**
   - **Error**: `null value in column "organization_id" violates not-null constraint`
   - **Cause**: Some users in your database don't have an `organization_id` set
   - **Solution**: 
     1. Run `fix_users_without_org.sql` to identify users without organization_id
     2. Choose either Option A (assign to existing org) or Option B (create default org)
     3. Apply the fix, then re-run Part 4
   - **Alternative**: Part 4 will now skip users without organization_id and show a warning

### Error Recovery:
If any part fails, you can:
1. Fix the issue in the failed part
2. Re-run that specific part
3. Continue with the remaining parts

## Post-Migration Setup

After successful migration:

1. **Update Application Configuration**
   - Ensure backend services reference the new tables
   - Update API endpoints to use new schema

2. **Test Campaign Creation**
   - Create a test campaign to verify functionality
   - Test campaign ID generation
   - Verify credit system works

3. **Monitor Performance**
   - Check query performance with new indexes
   - Monitor trigger execution
   - Verify constraint enforcement

## Support

If you encounter issues:
1. Check the error messages carefully
2. Verify the execution order was followed
3. Check database logs for detailed error information
4. Ensure all prerequisites are met

The campaign system is now ready for production use with all Instructions 1-16 implemented!
