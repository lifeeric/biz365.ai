-- =============================================
-- ONBOARDING SYSTEM DATABASE SCHEMA
-- =============================================
-- This file creates the necessary tables for the onboarding system
-- Run this SQL to set up the database schema

-- Create user_onboarding_steps table if it doesn't exist
CREATE TABLE IF NOT EXISTS app.user_onboarding_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
    step_name VARCHAR(50) NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    step_data JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure one record per user per step
    UNIQUE(user_id, step_name)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_onboarding_steps_user_id 
ON app.user_onboarding_steps(user_id);

CREATE INDEX IF NOT EXISTS idx_user_onboarding_steps_step_name 
ON app.user_onboarding_steps(step_name);

-- Create index for completed steps
CREATE INDEX IF NOT EXISTS idx_user_onboarding_steps_completed 
ON app.user_onboarding_steps(completed) WHERE completed = TRUE;

-- Add onboarding_completed column to users table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'users' 
        AND column_name = 'onboarding_completed'
    ) THEN
        ALTER TABLE app.users ADD COLUMN onboarding_completed BOOLEAN DEFAULT FALSE;
    END IF;
END $$;

-- Create function to update onboarding completion status
CREATE OR REPLACE FUNCTION app.update_user_onboarding_status()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if all 3 steps are completed
    IF (
        SELECT COUNT(*) 
        FROM app.user_onboarding_steps 
        WHERE user_id = NEW.user_id 
        AND completed = TRUE 
        AND step_name IN ('step1_company_info', 'step2_business_address', 'step3_business_goals')
    ) = 3 THEN
        -- Update user's onboarding_completed status
        UPDATE app.users 
        SET onboarding_completed = TRUE, updated_at = NOW()
        WHERE id = NEW.user_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update onboarding status
DROP TRIGGER IF EXISTS trigger_update_onboarding_status ON app.user_onboarding_steps;
CREATE TRIGGER trigger_update_onboarding_status
    AFTER INSERT OR UPDATE ON app.user_onboarding_steps
    FOR EACH ROW
    EXECUTE FUNCTION app.update_user_onboarding_status();

-- Create function to get user onboarding progress
CREATE OR REPLACE FUNCTION app.get_user_onboarding_progress(p_user_id UUID)
RETURNS TABLE (
    step_name VARCHAR(50),
    completed BOOLEAN,
    step_data JSONB,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    progress_percentage INTEGER
) AS $$
DECLARE
    total_steps INTEGER := 3;
    completed_steps INTEGER;
BEGIN
    -- Count completed steps
    SELECT COUNT(*) INTO completed_steps
    FROM app.user_onboarding_steps
    WHERE user_id = p_user_id AND completed = TRUE;
    
    -- Return all steps with progress
    RETURN QUERY
    SELECT 
        uos.step_name,
        uos.completed,
        uos.step_data,
        uos.created_at,
        uos.updated_at,
        ROUND((completed_steps::DECIMAL / total_steps) * 100)::INTEGER as progress_percentage
    FROM app.user_onboarding_steps uos
    WHERE uos.user_id = p_user_id
    ORDER BY 
        CASE uos.step_name 
            WHEN 'step1_company_info' THEN 1
            WHEN 'step2_business_address' THEN 2
            WHEN 'step3_business_goals' THEN 3
            ELSE 4
        END;
END;
$$ LANGUAGE plpgsql;

-- Insert sample data structure for reference
-- This shows what the step_data JSONB should contain for each step

-- Step 1: Company Information
-- {
--   "companyName": "My Business",
--   "industry": "food-beverage",
--   "subIndustry": "Quick Service Eatery",
--   "numberOfBranches": 3,
--   "completed": true,
--   "route": "/onboarding/step1"
-- }

-- Step 2: Business Address
-- {
--   "address": "123 Main Street, Downtown",
--   "city": "New York",
--   "state": "New York",
--   "country": "US",
--   "pincode": "10001",
--   "completed": true,
--   "route": "/onboarding/step2"
-- }

-- Step 3: Business Goals
-- {
--   "businessAims": ["increase-sales", "improve-efficiency", "better-customer-service"],
--   "otherAim": "Custom goal description",
--   "completed": true,
--   "route": "/onboarding/step3"
-- }

-- Grant necessary permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON app.user_onboarding_steps TO biz365_user;
GRANT USAGE ON SCHEMA app TO biz365_user;
GRANT EXECUTE ON FUNCTION app.update_user_onboarding_status() TO biz365_user;
GRANT EXECUTE ON FUNCTION app.get_user_onboarding_progress(UUID) TO biz365_user;

-- Add comments for documentation
COMMENT ON TABLE app.user_onboarding_steps IS 'Stores user onboarding progress and data for each step';
COMMENT ON COLUMN app.user_onboarding_steps.step_name IS 'Name of the onboarding step (step1_company_info, step2_business_address, step3_business_goals)';
COMMENT ON COLUMN app.user_onboarding_steps.step_data IS 'JSON data containing the form data for this step';
COMMENT ON COLUMN app.user_onboarding_steps.completed IS 'Whether this step has been completed by the user';

COMMENT ON FUNCTION app.update_user_onboarding_status() IS 'Automatically updates user.onboarding_completed when all 3 steps are done';
COMMENT ON FUNCTION app.get_user_onboarding_progress(UUID) IS 'Returns user onboarding progress with percentage completion';

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Onboarding database schema created successfully!';
    RAISE NOTICE 'Tables created: app.user_onboarding_steps';
    RAISE NOTICE 'Functions created: app.update_user_onboarding_status(), app.get_user_onboarding_progress()';
    RAISE NOTICE 'Triggers created: trigger_update_onboarding_status';
    RAISE NOTICE 'Ready to handle onboarding data!';
END $$;
