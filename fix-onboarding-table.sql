-- Fix user_onboarding_steps table structure
-- This ensures all required columns exist for the onboarding system

-- 1. Check if table exists and create if not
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

-- 2. Add any missing columns (in case table exists but is incomplete)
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

-- 4. Verify table structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'app' 
AND table_name = 'user_onboarding_steps'
ORDER BY ordinal_position;

-- 5. Check current data
SELECT COUNT(*) as total_records FROM app.user_onboarding_steps;
