-- Add OAuth login function (essential for OAuth to work)
-- This is the critical function that the OAuth system depends on

-- Add function to handle OAuth login with proper organization logic
CREATE OR REPLACE FUNCTION app.handle_oauth_login(
    p_email VARCHAR(255),
    p_google_id VARCHAR(255) DEFAULT NULL,
    p_apple_id VARCHAR(255) DEFAULT NULL,
    p_name VARCHAR(255) DEFAULT NULL
)
RETURNS TABLE(
    user_id UUID,
    organization_id UUID,
    is_new_user BOOLEAN,
    success BOOLEAN,
    message TEXT
) AS $$
DECLARE
    v_user_id UUID;
    v_organization_id UUID;
    v_existing_user RECORD;
    v_first_name VARCHAR(100);
    v_last_name VARCHAR(100);
BEGIN
    -- Parse name if provided
    IF p_name IS NOT NULL THEN
        v_first_name := SPLIT_PART(p_name, ' ', 1);
        v_last_name := SPLIT_PART(p_name, ' ', 2);
        IF v_last_name = '' THEN
            v_last_name := NULL;
        END IF;
    END IF;
    
    -- Check if user exists
    SELECT * INTO v_existing_user 
    FROM app.users 
    WHERE email = p_email AND deleted_at IS NULL;
    
    IF v_existing_user IS NOT NULL THEN
        -- Existing user - link to organization if needed
        v_user_id := v_existing_user.id;
        v_organization_id := v_existing_user.organization_id;
        
        -- Update OAuth IDs if missing
        IF p_google_id IS NOT NULL AND v_existing_user.google_id IS NULL THEN
            UPDATE app.users SET google_id = p_google_id, updated_at = NOW() WHERE id = v_user_id;
        END IF;
        
        IF p_apple_id IS NOT NULL AND v_existing_user.apple_id IS NULL THEN
            UPDATE app.users SET apple_id = p_apple_id, updated_at = NOW() WHERE id = v_user_id;
        END IF;
        
        -- Ensure user has organization
        IF v_organization_id IS NULL THEN
            -- Create default organization for existing user
            INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
            VALUES (COALESCE(p_email, 'User') || '''s Organization', FALSE, NOW(), NOW())
            RETURNING id INTO v_organization_id;
            
            -- Update user's organization_id
            UPDATE app.users 
            SET organization_id = v_organization_id, updated_at = NOW()
            WHERE id = v_user_id;
            
            -- Create organization membership
            INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
            VALUES (v_organization_id, v_user_id, 'owner', NOW(), NOW())
            ON CONFLICT (user_id, organization_id) DO NOTHING;
        END IF;
        
        RETURN QUERY SELECT v_user_id, v_organization_id, FALSE, TRUE, 'Existing user logged in'::TEXT;
    ELSE
        -- New user - create with organization
        v_organization_id := gen_random_uuid();
        
        -- Create organization first
        INSERT INTO app.organizations (id, name, is_demo, created_at, updated_at)
        VALUES (v_organization_id, COALESCE(v_first_name || ' ' || v_last_name, 'User') || '''s Organization', FALSE, NOW(), NOW());
        
        -- Create user
        INSERT INTO app.users (
            email, first_name, last_name, google_id, apple_id, 
            organization_id, email_verified_at, onboarding_completed,
            created_at, updated_at
        )
        VALUES (
            p_email, v_first_name, v_last_name, p_google_id, p_apple_id,
            v_organization_id, NOW(), TRUE,
            NOW(), NOW()
        )
        RETURNING id INTO v_user_id;
        
        -- Create organization membership
        INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
        VALUES (v_organization_id, v_user_id, 'owner', NOW(), NOW());
        
        RETURN QUERY SELECT v_user_id, v_organization_id, TRUE, TRUE, 'New user created successfully'::TEXT;
    END IF;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION app.handle_oauth_login IS 'Handles OAuth login with proper organization logic';
