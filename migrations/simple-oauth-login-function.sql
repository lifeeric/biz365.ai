-- Simple, robust OAuth login function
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
    SELECT u.id, u.organization_id, u.google_id, u.apple_id
    INTO v_existing_user
    FROM app.users u
    WHERE u.email = p_email AND u.deleted_at IS NULL;
    
    IF v_existing_user.id IS NOT NULL THEN
        -- Existing user found
        v_user_id := v_existing_user.id;
        v_organization_id := v_existing_user.organization_id;
        
        -- Update OAuth IDs if provided and different
        IF p_google_id IS NOT NULL AND (v_existing_user.google_id IS NULL OR v_existing_user.google_id != p_google_id) THEN
            UPDATE app.users SET google_id = p_google_id, updated_at = NOW() WHERE id = v_user_id;
        END IF;
        
        IF p_apple_id IS NOT NULL AND (v_existing_user.apple_id IS NULL OR v_existing_user.apple_id != p_apple_id) THEN
            UPDATE app.users SET apple_id = p_apple_id, updated_at = NOW() WHERE id = v_user_id;
        END IF;
        
        -- Ensure user has organization
        IF v_organization_id IS NULL THEN
            v_organization_id := gen_random_uuid();
            
            INSERT INTO app.organizations (id, name, is_demo, created_at, updated_at)
            VALUES (v_organization_id, COALESCE(p_email, 'User') || '''s Organization', FALSE, NOW(), NOW());
            
            UPDATE app.users 
            SET organization_id = v_organization_id, updated_at = NOW()
            WHERE id = v_user_id;
            
            INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
            VALUES (v_organization_id, v_user_id, 'owner', NOW(), NOW())
            ON CONFLICT (user_id, organization_id) DO NOTHING;
        END IF;
        
        RETURN QUERY SELECT v_user_id, v_organization_id, FALSE, TRUE, 'Existing user logged in'::TEXT;
    ELSE
        -- New user - create with organization
        v_user_id := gen_random_uuid();
        v_organization_id := gen_random_uuid();
        
        -- Create organization first
        INSERT INTO app.organizations (id, name, is_demo, created_at, updated_at)
        VALUES (v_organization_id, COALESCE(v_first_name || ' ' || v_last_name, p_email, 'User') || '''s Organization', FALSE, NOW(), NOW());
        
        -- Create user
        INSERT INTO app.users (
            id, email, first_name, last_name, google_id, apple_id, 
            organization_id, email_verified_at, onboarding_completed,
            created_at, updated_at
        )
        VALUES (
            v_user_id, p_email, v_first_name, v_last_name, p_google_id, p_apple_id,
            v_organization_id, NOW(), TRUE,
            NOW(), NOW()
        );
        
        -- Create organization membership
        INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
        VALUES (v_organization_id, v_user_id, 'owner', NOW(), NOW());
        
        RETURN QUERY SELECT v_user_id, v_organization_id, TRUE, TRUE, 'New user created successfully'::TEXT;
    END IF;
    
EXCEPTION
    WHEN unique_violation THEN
        -- Handle race condition - user was created by another process
        SELECT u.id, u.organization_id
        INTO v_existing_user
        FROM app.users u
        WHERE u.email = p_email AND u.deleted_at IS NULL;
        
        IF v_existing_user.id IS NOT NULL THEN
            v_user_id := v_existing_user.id;
            v_organization_id := v_existing_user.organization_id;
            RETURN QUERY SELECT v_user_id, v_organization_id, FALSE, TRUE, 'Existing user found after conflict'::TEXT;
        ELSE
            RETURN QUERY SELECT NULL::UUID, NULL::UUID, FALSE, FALSE, 'User creation failed'::TEXT;
        END IF;
    WHEN OTHERS THEN
        RETURN QUERY SELECT NULL::UUID, NULL::UUID, FALSE, FALSE, 'Error: ' || SQLERRM::TEXT;
END;
$$ LANGUAGE plpgsql;
