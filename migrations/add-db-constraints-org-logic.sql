-- Add database constraints and organization logic
-- Migration for Task 6: DB constraints & org logic

-- Add partial unique indexes on users table
DO $$
BEGIN
    -- Create unique index on users(email) WHERE deleted_at IS NULL if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'users' AND indexname = 'idx_users_email_active') THEN
        CREATE UNIQUE INDEX idx_users_email_active ON app.users(email) WHERE deleted_at IS NULL;
    END IF;
    
    -- Create unique index on users(google_id) WHERE deleted_at IS NULL if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'users' AND indexname = 'idx_users_google_id_active') THEN
        CREATE UNIQUE INDEX idx_users_google_id_active ON app.users(google_id) WHERE google_id IS NOT NULL AND deleted_at IS NULL;
    END IF;
    
    -- Create unique index on users(apple_id) WHERE deleted_at IS NULL if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'users' AND indexname = 'idx_users_apple_id_active') THEN
        CREATE UNIQUE INDEX idx_users_apple_id_active ON app.users(apple_id) WHERE apple_id IS NOT NULL AND deleted_at IS NULL;
    END IF;
END $$;

-- Add organization_id constraint to users table if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_constraint 
        WHERE conname = 'fk_users_organization_id'
          AND conrelid = 'app.users'::regclass
    ) THEN
        ALTER TABLE app.users 
        ADD CONSTRAINT fk_users_organization_id 
        FOREIGN KEY (organization_id) REFERENCES app.organizations(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Add unique constraints on organization_members table
DO $$
BEGIN
    -- Create unique index on organization_members (user_id, organization_id) if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_user_org') THEN
        CREATE UNIQUE INDEX idx_organization_members_user_org ON app.organization_members(user_id, organization_id);
    END IF;
    
    -- Create partial unique index on organization_members WHERE deleted_at IS NULL if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_active') THEN
        CREATE UNIQUE INDEX idx_organization_members_active ON app.organization_members(user_id, organization_id) WHERE deleted_at IS NULL;
    END IF;
    
    -- Create constraint to ensure user can only be in one organization as owner if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_owner') THEN
        CREATE UNIQUE INDEX idx_organization_members_owner ON app.organization_members(user_id) WHERE role = 'owner' AND deleted_at IS NULL;
    END IF;
    
    -- Create constraint to ensure organization has only one owner if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_org_owner') THEN
        CREATE UNIQUE INDEX idx_organization_members_org_owner ON app.organization_members(organization_id) WHERE role = 'owner' AND deleted_at IS NULL;
    END IF;
END $$;

-- Add constraint to ensure user has organization_id if they have organization membership
CREATE OR REPLACE FUNCTION app.validate_user_organization_consistency()
RETURNS TRIGGER AS $$
BEGIN
    -- If user has organization_id, ensure they have membership
    IF NEW.organization_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM app.organization_members 
            WHERE user_id = NEW.id 
            AND organization_id = NEW.organization_id 
            AND deleted_at IS NULL
        ) THEN
            RAISE EXCEPTION 'User organization_id must match active organization membership';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_user_organization_consistency
    AFTER INSERT OR UPDATE ON app.users
    FOR EACH ROW
    EXECUTE FUNCTION app.validate_user_organization_consistency();

-- Add function to create user with organization (signup path)
CREATE OR REPLACE FUNCTION app.create_user_with_organization(
    p_email VARCHAR(255),
    p_first_name VARCHAR(100),
    p_last_name VARCHAR(100),
    p_google_id VARCHAR(255) DEFAULT NULL,
    p_apple_id VARCHAR(255) DEFAULT NULL,
    p_phone VARCHAR(20) DEFAULT NULL,
    p_password_hash VARCHAR(255) DEFAULT NULL
)
RETURNS TABLE(
    user_id UUID,
    organization_id UUID,
    success BOOLEAN,
    message TEXT
) AS $$
DECLARE
    v_user_id UUID;
    v_organization_id UUID;
    v_organization_name VARCHAR(255);
BEGIN
    -- Check if user already exists
    IF EXISTS (SELECT 1 FROM app.users WHERE email = p_email AND deleted_at IS NULL) THEN
        RETURN QUERY SELECT NULL::UUID, NULL::UUID, FALSE, 'User already exists'::TEXT;
        RETURN;
    END IF;
    
    -- Create organization first
    v_organization_name := COALESCE(p_first_name || ' ' || p_last_name, 'User') || '''s Organization';
    
    INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
    VALUES (v_organization_name, FALSE, NOW(), NOW())
    RETURNING id INTO v_organization_id;
    
    -- Create user
    INSERT INTO app.users (
        email, first_name, last_name, google_id, apple_id, phone, 
        password_hash, organization_id, email_verified_at, onboarding_completed,
        created_at, updated_at
    )
    VALUES (
        p_email, p_first_name, p_last_name, p_google_id, p_apple_id, p_phone,
        p_password_hash, v_organization_id, NOW(), TRUE,
        NOW(), NOW()
    )
    RETURNING id INTO v_user_id;
    
    -- Create organization membership
    INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
    VALUES (v_organization_id, v_user_id, 'owner', NOW(), NOW());
    
    RETURN QUERY SELECT v_user_id, v_organization_id, TRUE, 'User and organization created successfully'::TEXT;
END;
$$ LANGUAGE plpgsql;

-- Add function to link existing user to organization (login path)
CREATE OR REPLACE FUNCTION app.link_user_to_organization(
    p_user_id UUID,
    p_organization_id UUID DEFAULT NULL
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT
) AS $$
DECLARE
    v_organization_id UUID;
    v_organization_name VARCHAR(255);
    v_user_email VARCHAR(255);
BEGIN
    -- Get user email for organization naming
    SELECT email INTO v_user_email FROM app.users WHERE id = p_user_id;
    
    -- If no organization_id provided, create default organization
    IF p_organization_id IS NULL THEN
        v_organization_name := COALESCE(v_user_email, 'User') || '''s Organization';
        
        INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
        VALUES (v_organization_name, FALSE, NOW(), NOW())
        RETURNING id INTO v_organization_id;
    ELSE
        v_organization_id := p_organization_id;
    END IF;
    
    -- Update user's organization_id
    UPDATE app.users 
    SET organization_id = v_organization_id, updated_at = NOW()
    WHERE id = p_user_id;
    
    -- Create organization membership if not exists
    INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
    VALUES (v_organization_id, p_user_id, 'owner', NOW(), NOW())
    ON CONFLICT (user_id, organization_id) DO NOTHING;
    
    RETURN QUERY SELECT TRUE, 'User linked to organization successfully'::TEXT;
END;
$$ LANGUAGE plpgsql;

-- Add function to prevent accidental organization creation on login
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
            PERFORM app.link_user_to_organization(v_user_id);
            SELECT organization_id INTO v_organization_id FROM app.users WHERE id = v_user_id;
        END IF;
        
        RETURN QUERY SELECT v_user_id, v_organization_id, FALSE, TRUE, 'Existing user logged in'::TEXT;
    ELSE
        -- New user - create with organization
        SELECT user_id, organization_id, success, message INTO v_user_id, v_organization_id, success, message
        FROM app.create_user_with_organization(
            p_email, 
            v_first_name, 
            v_last_name, 
            p_google_id, 
            p_apple_id
        );
        
        RETURN QUERY SELECT v_user_id, v_organization_id, TRUE, success, message;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Add function to get user's organization
CREATE OR REPLACE FUNCTION app.get_user_organization(p_user_id UUID)
RETURNS TABLE(
    organization_id UUID,
    organization_name VARCHAR(255),
    user_role VARCHAR(50)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        o.id,
        o.name,
        om.role
    FROM app.organizations o
    JOIN app.organization_members om ON o.id = om.organization_id
    WHERE om.user_id = p_user_id 
    AND om.deleted_at IS NULL
    AND o.deleted_at IS NULL
    ORDER BY om.created_at ASC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- Add function to check if user is organization owner
CREATE OR REPLACE FUNCTION app.is_user_organization_owner(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM app.organization_members 
        WHERE user_id = p_user_id 
        AND role = 'owner' 
        AND deleted_at IS NULL
    );
END;
$$ LANGUAGE plpgsql;

-- Add function to transfer organization ownership
CREATE OR REPLACE FUNCTION app.transfer_organization_ownership(
    p_current_owner_id UUID,
    p_new_owner_id UUID
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT
) AS $$
DECLARE
    v_organization_id UUID;
BEGIN
    -- Get current owner's organization
    SELECT organization_id INTO v_organization_id
    FROM app.users 
    WHERE id = p_current_owner_id AND deleted_at IS NULL;
    
    IF v_organization_id IS NULL THEN
        RETURN QUERY SELECT FALSE, 'Current user has no organization'::TEXT;
        RETURN;
    END IF;
    
    -- Check if new owner is member of the organization
    IF NOT EXISTS (
        SELECT 1 FROM app.organization_members 
        WHERE user_id = p_new_owner_id 
        AND organization_id = v_organization_id 
        AND deleted_at IS NULL
    ) THEN
        RETURN QUERY SELECT FALSE, 'New owner is not a member of the organization'::TEXT;
        RETURN;
    END IF;
    
    -- Transfer ownership
    UPDATE app.organization_members 
    SET role = 'member', updated_at = NOW()
    WHERE user_id = p_current_owner_id AND organization_id = v_organization_id;
    
    UPDATE app.organization_members 
    SET role = 'owner', updated_at = NOW()
    WHERE user_id = p_new_owner_id AND organization_id = v_organization_id;
    
    -- Update user's organization_id
    UPDATE app.users 
    SET organization_id = v_organization_id, updated_at = NOW()
    WHERE id = p_new_owner_id;
    
    RETURN QUERY SELECT TRUE, 'Ownership transferred successfully'::TEXT;
END;
$$ LANGUAGE plpgsql;

-- Add comments for documentation
COMMENT ON FUNCTION app.create_user_with_organization IS 'Creates a new user with their own organization (signup path)';
COMMENT ON FUNCTION app.link_user_to_organization IS 'Links an existing user to an organization (login path)';
COMMENT ON FUNCTION app.handle_oauth_login IS 'Handles OAuth login with proper organization logic';
COMMENT ON FUNCTION app.get_user_organization IS 'Gets the organization details for a user';
COMMENT ON FUNCTION app.is_user_organization_owner IS 'Checks if a user is the owner of their organization';
COMMENT ON FUNCTION app.transfer_organization_ownership IS 'Transfers organization ownership to another member';

-- Add indexes for performance (with existence check)
DO $$
BEGIN
    -- Create index on users.organization_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'users' AND indexname = 'idx_users_organization_id') THEN
        CREATE INDEX idx_users_organization_id ON app.users(organization_id);
    END IF;
    
    -- Create index on organization_members.user_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_user_id') THEN
        CREATE INDEX idx_organization_members_user_id ON app.organization_members(user_id);
    END IF;
    
    -- Create index on organization_members.organization_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_organization_id') THEN
        CREATE INDEX idx_organization_members_organization_id ON app.organization_members(organization_id);
    END IF;
    
    -- Create index on organization_members.role if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'organization_members' AND indexname = 'idx_organization_members_role') THEN
        CREATE INDEX idx_organization_members_role ON app.organization_members(role);
    END IF;
END $$;
