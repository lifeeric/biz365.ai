-- Complete fix for onboarding system
-- This ensures the table exists with all required columns and sample data

-- 1. Create the table with all required columns
CREATE TABLE IF NOT EXISTS app.user_onboarding_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    step_name TEXT NOT NULL,
    completed BOOLEAN DEFAULT false,
    step_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, step_name)
);

-- 2. Add missing columns if they don't exist
DO $$ 
BEGIN
    -- Add step_data column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'app' 
                   AND table_name = 'user_onboarding_steps' 
                   AND column_name = 'step_data') THEN
        ALTER TABLE app.user_onboarding_steps ADD COLUMN step_data JSONB;
    END IF;
    
    -- Add completed column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'app' 
                   AND table_name = 'user_onboarding_steps' 
                   AND column_name = 'completed') THEN
        ALTER TABLE app.user_onboarding_steps ADD COLUMN completed BOOLEAN DEFAULT false;
    END IF;
    
    -- Add updated_at column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'app' 
                   AND table_name = 'user_onboarding_steps' 
                   AND column_name = 'updated_at') THEN
        ALTER TABLE app.user_onboarding_steps ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- 3. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_onboarding_steps_user_id ON app.user_onboarding_steps(user_id);
CREATE INDEX IF NOT EXISTS idx_user_onboarding_steps_step_name ON app.user_onboarding_steps(step_name);
CREATE INDEX IF NOT EXISTS idx_user_onboarding_steps_completed ON app.user_onboarding_steps(completed);

-- 4. Insert sample data for admin user
INSERT INTO app.user_onboarding_steps (
    user_id, 
    step_name, 
    completed, 
    step_data, 
    created_at, 
    updated_at
) 
SELECT 
    u.id,
    'step1_company_info',
    false,
    '{"route": "/onboarding/step1", "companyName": "", "industry": "", "subIndustry": "", "numberOfBranches": 1, "completed": false}',
    NOW(),
    NOW()
FROM app.users u 
WHERE u.email = 'admin@biz365.ai'
AND NOT EXISTS (
    SELECT 1 FROM app.user_onboarding_steps uos 
    WHERE uos.user_id = u.id AND uos.step_name = 'step1_company_info'
);

-- 5. Verify the table structure
SELECT 'Table Structure:' as info;
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'user_onboarding_steps'
ORDER BY ordinal_position;

-- 6. Show current data
SELECT 'Current Data:' as info;
SELECT 
    u.email,
    uos.step_name,
    uos.completed,
    uos.step_data,
    uos.created_at
FROM app.user_onboarding_steps uos
JOIN app.users u ON u.id = uos.user_id
ORDER BY u.email, uos.created_at;
