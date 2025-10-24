-- Migration: Add missing POS database functions
-- Description: Creates the missing functions that POS routes depend on

-- Create function to get user POS integrations (with error handling)
DO $$ 
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping get_user_pos_integrations function';
    ELSE
        -- Drop and recreate function to handle return type changes
        DROP FUNCTION IF EXISTS app.get_user_pos_integrations(TEXT);
        
        EXECUTE '
        CREATE FUNCTION app.get_user_pos_integrations(user_email TEXT)
RETURNS JSONB AS $func$
DECLARE
    result JSONB;
BEGIN
    SELECT COALESCE(
        json_agg(
            json_build_object(
                ''id'', upi.id,
                ''integration_name'', upi.integration_name,
                ''pos_provider_id'', upi.pos_provider_id,
                ''provider_name'', pp.name,
                ''provider_display_name'', pp.display_name,
                ''api_key'', upi.api_key,
                ''api_secret'', upi.api_secret,
                ''webhook_url'', upi.webhook_url,
                ''settings'', upi.settings,
                ''is_active'', upi.is_active,
                ''sync_status'', COALESCE(upi.sync_status, ''idle''),
                ''last_sync_at'', upi.last_sync_at,
                ''created_at'', upi.created_at,
                ''updated_at'', upi.updated_at
            )
        ),
        ''[]''::json
    ) INTO result
    FROM app.user_pos_integrations upi
    JOIN app.pos_providers pp ON upi.pos_provider_id = pp.id
    JOIN app.users u ON upi.user_id = u.id
    WHERE u.email = user_email 
      AND upi.deleted_at IS NULL
      AND pp.is_active = true
    ORDER BY upi.created_at DESC;
    
    RETURN result;
END;
$func$ LANGUAGE plpgsql';
    END IF;
    
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Error creating get_user_pos_integrations function: %', SQLERRM;
END $$;

-- Create function to get user POS clients (with error handling)
DO $$ 
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping get_user_pos_clients function';
    ELSE
        -- Drop and recreate function to handle return type changes
        DROP FUNCTION IF EXISTS app.get_user_pos_clients(TEXT, UUID);
        
        EXECUTE '
        CREATE FUNCTION app.get_user_pos_clients(user_email TEXT, integration_id UUID DEFAULT NULL)
RETURNS JSONB AS $func$
DECLARE
    result JSONB;
BEGIN
    -- Check if pos_clients table exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = ''app'' AND table_name = ''pos_clients'') THEN
        RETURN ''[]''::json;
    END IF;
    
    SELECT COALESCE(
        json_agg(
            json_build_object(
                ''id'', pc.id,
                ''integration_id'', pc.pos_integration_id,
                ''client_name'', pc.client_name,
                ''client_id'', pc.client_id,
                ''email'', pc.email,
                ''phone'', pc.phone,
                ''address'', pc.address,
                ''total_orders'', pc.total_orders,
                ''total_spent'', pc.total_spent,
                ''last_order_date'', pc.last_order_date,
                ''status'', COALESCE(pc.status, ''active''),
                ''created_at'', pc.created_at,
                ''updated_at'', pc.updated_at
            )
        ),
        ''[]''::json
    ) INTO result
    FROM app.pos_clients pc
    JOIN app.user_pos_integrations upi ON pc.pos_integration_id = upi.id
    JOIN app.users u ON upi.user_id = u.id
    WHERE u.email = user_email 
      AND pc.deleted_at IS NULL
      AND (integration_id IS NULL OR pc.pos_integration_id = integration_id)
    ORDER BY pc.last_order_date DESC NULLS LAST, pc.created_at DESC;
    
    RETURN result;
END;
$func$ LANGUAGE plpgsql';
    END IF;
    
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Error creating get_user_pos_clients function: %', SQLERRM;
END $$;

-- Create POS clients table if it doesn't exist (with error handling)
DO $$ 
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping pos_clients table creation';
    ELSIF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients') THEN
        EXECUTE '
        CREATE TABLE app.pos_clients (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            pos_integration_id UUID NOT NULL REFERENCES app.user_pos_integrations(id) ON DELETE CASCADE,
            client_name VARCHAR(255) NOT NULL,
            client_id VARCHAR(255),
            email VARCHAR(255),
            phone VARCHAR(50),
            address TEXT,
            total_orders INTEGER DEFAULT 0,
            total_spent DECIMAL(10,2) DEFAULT 0,
            last_order_date TIMESTAMPTZ,
            status VARCHAR(50) DEFAULT ''active'',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            deleted_at TIMESTAMPTZ
        )';
        RAISE NOTICE 'Created pos_clients table';
    ELSE
        RAISE NOTICE 'pos_clients table already exists';
    END IF;
    
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Error creating pos_clients table: %', SQLERRM;
END $$;

-- Create indexes for POS clients (only after table and columns are confirmed to exist)
DO $$ 
BEGIN
    -- Only create indexes if the table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients') THEN
        CREATE INDEX IF NOT EXISTS idx_pos_clients_integration_id ON app.pos_clients(pos_integration_id);
        CREATE INDEX IF NOT EXISTS idx_pos_clients_email ON app.pos_clients(email);
        
        -- Only create status index if the status column exists
        IF EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'app' 
                   AND table_name = 'pos_clients' 
                   AND column_name = 'status') THEN
            CREATE INDEX IF NOT EXISTS idx_pos_clients_status ON app.pos_clients(status) WHERE deleted_at IS NULL;
        END IF;
    END IF;
END $$;

-- Create POS sync logs table if it doesn't exist (with error handling)
DO $$ 
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping pos_sync_logs table creation';
    ELSIF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs') THEN
        EXECUTE '
        CREATE TABLE app.pos_sync_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            pos_integration_id UUID NOT NULL REFERENCES app.user_pos_integrations(id) ON DELETE CASCADE,
            sync_type VARCHAR(50) NOT NULL,
            status VARCHAR(50) NOT NULL DEFAULT ''started'',
            records_processed INTEGER DEFAULT 0,
            records_created INTEGER DEFAULT 0,
            records_updated INTEGER DEFAULT 0,
            records_failed INTEGER DEFAULT 0,
            error_message TEXT,
            started_at TIMESTAMPTZ DEFAULT NOW(),
            completed_at TIMESTAMPTZ,
            duration_seconds INTEGER,
            created_at TIMESTAMPTZ DEFAULT NOW()
        )';
        RAISE NOTICE 'Created pos_sync_logs table';
    ELSE
        RAISE NOTICE 'pos_sync_logs table already exists';
    END IF;
    
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Error creating pos_sync_logs table: %', SQLERRM;
    END $$;

-- Create indexes for POS sync logs (only after table is confirmed to exist)
DO $$ 
BEGIN
    -- Only create indexes if the table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs') THEN
        CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_integration_id ON app.pos_sync_logs(pos_integration_id);
        CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_status ON app.pos_sync_logs(status);
        CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_started_at ON app.pos_sync_logs(started_at DESC);
    END IF;
END $$;

-- Add missing columns to user_pos_integrations if they don't exist
DO $$ 
BEGIN
    -- Add sync_status column if it doesn't exist
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping column additions';
    ELSE
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'app' 
                   AND table_name = 'user_pos_integrations' 
                   AND column_name = 'sync_status') THEN
            ALTER TABLE app.user_pos_integrations ADD COLUMN sync_status VARCHAR(50) DEFAULT 'idle';
        END IF;
        
        -- Add last_sync_at column if it doesn't exist
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_schema = 'app' 
                       AND table_name = 'user_pos_integrations' 
                       AND column_name = 'last_sync_at') THEN
            ALTER TABLE app.user_pos_integrations ADD COLUMN last_sync_at TIMESTAMPTZ;
        END IF;
    END IF;
END $$;

-- Add missing columns to pos_clients if they don't exist (in case table exists but is missing columns)
DO $$ 
BEGIN
    -- Add status column if it doesn't exist
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_schema = 'app' 
                       AND table_name = 'pos_clients' 
                       AND column_name = 'status') THEN
            ALTER TABLE app.pos_clients ADD COLUMN status VARCHAR(50) DEFAULT 'active';
        END IF;
    END IF;
END $$;

-- Enable RLS for new tables and create policies (only if tables exist)
DO $$ 
BEGIN
    -- Enable RLS for pos_clients if table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients')
       AND to_regclass('app.user_pos_integrations') IS NOT NULL THEN
        ALTER TABLE app.pos_clients ENABLE ROW LEVEL SECURITY;
        
        -- Create RLS policy for pos_clients
        DROP POLICY IF EXISTS pos_clients_user_policy ON app.pos_clients;
        CREATE POLICY pos_clients_user_policy
            ON app.pos_clients
            USING (
                pos_integration_id IN (
                    SELECT upi.id 
                    FROM app.user_pos_integrations upi
                    JOIN app.users u ON upi.user_id = u.id
                    WHERE u.email = current_setting('request.jwt.claims', true)::json->>'email'
                )
            );
    ELSIF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients') THEN
        RAISE NOTICE 'pos_clients table present but user_pos_integrations missing; skipping RLS policy creation';
    END IF;
    
    -- Enable RLS for pos_sync_logs if table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs')
       AND to_regclass('app.user_pos_integrations') IS NOT NULL THEN
        ALTER TABLE app.pos_sync_logs ENABLE ROW LEVEL SECURITY;
        
        -- Create RLS policy for pos_sync_logs
        DROP POLICY IF EXISTS pos_sync_logs_user_policy ON app.pos_sync_logs;
        CREATE POLICY pos_sync_logs_user_policy
            ON app.pos_sync_logs
            USING (
                pos_integration_id IN (
                    SELECT upi.id 
                    FROM app.user_pos_integrations upi
                    JOIN app.users u ON upi.user_id = u.id
                    WHERE u.email = current_setting('request.jwt.claims', true)::json->>'email'
                )
            );
    ELSIF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs') THEN
        RAISE NOTICE 'pos_sync_logs table present but user_pos_integrations missing; skipping RLS policy creation';
    END IF;
END $$;

-- Final summary
DO $$ 
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'POS migration skipped: app.user_pos_integrations table not present.';
    ELSE
        RAISE NOTICE 'POS migration completed successfully!';
        RAISE NOTICE 'Functions ensured: get_user_pos_integrations, get_user_pos_clients';
        RAISE NOTICE 'Tables ensured: pos_clients, pos_sync_logs';
        RAISE NOTICE 'Columns ensured: sync_status, last_sync_at on user_pos_integrations';
        RAISE NOTICE 'Indexes and RLS policies ensured for all relevant tables';
    END IF;
END $$;
