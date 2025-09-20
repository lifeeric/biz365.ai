-- Ultra-simple OAuth login function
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
BEGIN
    -- Check if user exists
    SELECT id, organization_id, google_id, apple_id
    INTO v_existing_user
    FROM app.users
    WHERE email = p_email AND deleted_at IS NULL;
    
    IF v_existing_user.id IS NOT NULL THEN
        -- Existing user
        v_user_id := v_existing_user.id;
        v_organization_id := v_existing_user.organization_id;
        
        -- Update Google ID if provided
        IF p_google_id IS NOT NULL AND (v_existing_user.google_id IS NULL OR v_existing_user.google_id != p_google_id) THEN
            UPDATE app.users SET google_id = p_google_id, updated_at = NOW() WHERE id = v_user_id;
        END IF;
        
        RETURN QUERY SELECT v_user_id, v_organization_id, FALSE, TRUE, 'Existing user logged in'::TEXT;
    ELSE
        -- New user - this should not happen for existing emails due to unique constraint
        RETURN QUERY SELECT NULL::UUID, NULL::UUID, FALSE, FALSE, 'User not found but should exist'::TEXT;
    END IF;
    
EXCEPTION
    WHEN OTHERS THEN
        RETURN QUERY SELECT NULL::UUID, NULL::UUID, FALSE, FALSE, 'Error: ' || SQLERRM::TEXT;
END;
$$ LANGUAGE plpgsql;
