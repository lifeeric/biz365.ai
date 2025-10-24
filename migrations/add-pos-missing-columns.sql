-- Migration: Add missing columns to POS tables
-- Description: Adds sync_status and last_sync_at columns to user_pos_integrations

-- Add missing columns to user_pos_integrations if they don't exist
DO $$ 
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NULL THEN
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping column additions';
    ELSE
        -- Add sync_status column if it doesn't exist
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                       WHERE table_schema = 'app' 
                       AND table_name = 'user_pos_integrations' 
                       AND column_name = 'sync_status') THEN
            ALTER TABLE app.user_pos_integrations ADD COLUMN sync_status VARCHAR(50) DEFAULT 'idle';
            UPDATE app.user_pos_integrations SET sync_status = 'idle' WHERE sync_status IS NULL;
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

-- Create POS clients table if it doesn't exist
DO $$
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NOT NULL THEN
        EXECUTE $ddl$
        CREATE TABLE IF NOT EXISTS app.pos_clients (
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
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
        )$ddl$;
    ELSE
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping pos_clients table creation';
    END IF;
END $$;

-- Create indexes for POS clients
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients') THEN
        CREATE INDEX IF NOT EXISTS idx_pos_clients_integration_id ON app.pos_clients(pos_integration_id);
        CREATE INDEX IF NOT EXISTS idx_pos_clients_email ON app.pos_clients(email);
        CREATE INDEX IF NOT EXISTS idx_pos_clients_status ON app.pos_clients(status) WHERE deleted_at IS NULL;
    END IF;
END $$;

-- Create POS sync logs table if it doesn't exist
DO $$
BEGIN
    IF to_regclass('app.user_pos_integrations') IS NOT NULL THEN
        EXECUTE $ddl$
        CREATE TABLE IF NOT EXISTS app.pos_sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pos_integration_id UUID NOT NULL REFERENCES app.user_pos_integrations(id) ON DELETE CASCADE,
    sync_type VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'started',
    records_processed INTEGER DEFAULT 0,
    records_created INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    records_failed INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    duration_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
        )$ddl$;
    ELSE
        RAISE NOTICE 'app.user_pos_integrations table not present; skipping pos_sync_logs table creation';
    END IF;
END $$;

-- Create indexes for POS sync logs
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs') THEN
        CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_integration_id ON app.pos_sync_logs(pos_integration_id);
        CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_status ON app.pos_sync_logs(status);
        CREATE INDEX IF NOT EXISTS idx_pos_sync_logs_started_at ON app.pos_sync_logs(started_at DESC);
    END IF;
END $$;

-- Enable RLS for new tables
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients') THEN
        ALTER TABLE app.pos_clients ENABLE ROW LEVEL SECURITY;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs') THEN
        ALTER TABLE app.pos_sync_logs ENABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- Create RLS policies for pos_clients
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_clients')
       AND to_regclass('app.user_pos_integrations') IS NOT NULL THEN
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
END $$;

-- Create RLS policies for pos_sync_logs
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'app' AND table_name = 'pos_sync_logs')
       AND to_regclass('app.user_pos_integrations') IS NOT NULL THEN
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
