-- Campaign System Improvements Migration
-- This migration adds foreign keys, indexes, constraints, and triggers to the campaign system
-- Run this as database owner in schema 'app'

-- Set schema
SET search_path TO app, public;

-- Step 1: Add Foreign Key Constraints (with error handling)
DO $$
BEGIN
    -- Campaign Assets
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_assets_campaign' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_assets ADD CONSTRAINT fk_campaign_assets_campaign 
                FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_assets_campaign';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_assets_campaign: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_assets_campaign already exists';
    END IF;

    -- Campaign Links
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_links_campaign' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_links ADD CONSTRAINT fk_campaign_links_campaign 
                FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_links_campaign';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_links_campaign: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_links_campaign already exists';
    END IF;

    -- Campaign Performance
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_performance_campaign' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_performance ADD CONSTRAINT fk_campaign_performance_campaign 
                FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_performance_campaign';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_performance_campaign: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_performance_campaign already exists';
    END IF;

    -- Campaign Sequences
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_sequences_campaign' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_sequences ADD CONSTRAINT fk_campaign_sequences_campaign 
                FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_sequences_campaign';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_sequences_campaign: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_sequences_campaign already exists';
    END IF;

    -- Campaign Analytics
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_analytics_campaign' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_analytics ADD CONSTRAINT fk_campaign_analytics_campaign 
                FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_analytics_campaign';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_analytics_campaign: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_analytics_campaign already exists';
    END IF;

    -- Campaign Templates -> Events
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_templates_event' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_templates ADD CONSTRAINT fk_campaign_templates_event 
                FOREIGN KEY (event_id) REFERENCES campaign_events(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_templates_event';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_templates_event: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_templates_event already exists';
    END IF;

    -- Campaign Templates -> Organizations
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaign_templates_organization' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_templates ADD CONSTRAINT fk_campaign_templates_organization 
                FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaign_templates_organization';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaign_templates_organization: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaign_templates_organization already exists';
    END IF;

    -- Campaigns -> Organizations
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaigns_organization' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaigns ADD CONSTRAINT fk_campaigns_organization 
                FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaigns_organization';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaigns_organization: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaigns_organization already exists';
    END IF;

    -- Campaigns -> Users
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaigns_user' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaigns ADD CONSTRAINT fk_campaigns_user 
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key: fk_campaigns_user';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add fk_campaigns_user: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Foreign key fk_campaigns_user already exists';
    END IF;
END $$;

-- Step 2: Add Performance Indexes (with error handling)
DO $$
BEGIN
    -- Campaigns indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaigns_organization_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaigns_organization_id ON campaigns (organization_id);
            RAISE NOTICE 'Created index: idx_campaigns_organization_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaigns_organization_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaigns_organization_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaigns_user_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaigns_user_id ON campaigns (user_id);
            RAISE NOTICE 'Created index: idx_campaigns_user_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaigns_user_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaigns_user_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaigns_status' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaigns_status ON campaigns (status);
            RAISE NOTICE 'Created index: idx_campaigns_status';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaigns_status: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaigns_status already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaigns_created_at' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaigns_created_at ON campaigns (created_at);
            RAISE NOTICE 'Created index: idx_campaigns_created_at';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaigns_created_at: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaigns_created_at already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaigns_org_status' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaigns_org_status ON campaigns (organization_id, status);
            RAISE NOTICE 'Created index: idx_campaigns_org_status';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaigns_org_status: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaigns_org_status already exists';
    END IF;

    -- Campaign Links indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_links_campaign_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_links_campaign_id ON campaign_links (campaign_id);
            RAISE NOTICE 'Created index: idx_campaign_links_campaign_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_links_campaign_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_links_campaign_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_links_link_code' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_links_link_code ON campaign_links (link_code);
            RAISE NOTICE 'Created index: idx_campaign_links_link_code';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_links_link_code: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_links_link_code already exists';
    END IF;

    -- Campaign Performance indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_performance_campaign_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_performance_campaign_id ON campaign_performance (campaign_id);
            RAISE NOTICE 'Created index: idx_campaign_performance_campaign_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_performance_campaign_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_performance_campaign_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_performance_campaign_date' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_performance_campaign_date ON campaign_performance (campaign_id, performance_date);
            RAISE NOTICE 'Created index: idx_campaign_performance_campaign_date';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_performance_campaign_date: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_performance_campaign_date already exists';
    END IF;

    -- Campaign Analytics indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_analytics_campaign_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_analytics_campaign_id ON campaign_analytics (campaign_id);
            RAISE NOTICE 'Created index: idx_campaign_analytics_campaign_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_analytics_campaign_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_analytics_campaign_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_analytics_campaign_event' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_analytics_campaign_event ON campaign_analytics (campaign_id, event_type);
            RAISE NOTICE 'Created index: idx_campaign_analytics_campaign_event';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_analytics_campaign_event: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_analytics_campaign_event already exists';
    END IF;

    -- Campaign Assets indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_assets_campaign_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_assets_campaign_id ON campaign_assets (campaign_id);
            RAISE NOTICE 'Created index: idx_campaign_assets_campaign_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_assets_campaign_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_assets_campaign_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_assets_campaign_position' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_assets_campaign_position ON campaign_assets (campaign_id, position);
            RAISE NOTICE 'Created index: idx_campaign_assets_campaign_position';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_assets_campaign_position: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_assets_campaign_position already exists';
    END IF;

    -- Campaign Sequences indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_sequences_campaign_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_sequences_campaign_id ON campaign_sequences (campaign_id);
            RAISE NOTICE 'Created index: idx_campaign_sequences_campaign_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_sequences_campaign_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_sequences_campaign_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_sequences_campaign_step' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_sequences_campaign_step ON campaign_sequences (campaign_id, step_number);
            RAISE NOTICE 'Created index: idx_campaign_sequences_campaign_step';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_sequences_campaign_step: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_sequences_campaign_step already exists';
    END IF;

    -- Campaign Templates indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_templates_organization_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_templates_organization_id ON campaign_templates (organization_id);
            RAISE NOTICE 'Created index: idx_campaign_templates_organization_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_templates_organization_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_templates_organization_id already exists';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_templates_event_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_templates_event_id ON campaign_templates (event_id);
            RAISE NOTICE 'Created index: idx_campaign_templates_event_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_templates_event_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_templates_event_id already exists';
    END IF;

    -- Campaign Events indexes
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_campaign_events_organization_id' AND schemaname = 'app') THEN
        BEGIN
            CREATE INDEX idx_campaign_events_organization_id ON campaign_events (organization_id);
            RAISE NOTICE 'Created index: idx_campaign_events_organization_id';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to create idx_campaign_events_organization_id: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Index idx_campaign_events_organization_id already exists';
    END IF;
END $$;

-- Step 3: Add Unique Constraints (with error handling)
DO $$
BEGIN
    -- Campaign Links unique constraint
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'uq_campaign_links_campaign_code' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_links ADD CONSTRAINT uq_campaign_links_campaign_code 
                UNIQUE (campaign_id, link_code);
            RAISE NOTICE 'Added unique constraint: uq_campaign_links_campaign_code';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add uq_campaign_links_campaign_code: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Unique constraint uq_campaign_links_campaign_code already exists';
    END IF;

    -- Campaign Performance unique constraint
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'uq_campaign_performance_campaign_date_channel' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaign_performance ADD CONSTRAINT uq_campaign_performance_campaign_date_channel 
                UNIQUE (campaign_id, performance_date, channel);
            RAISE NOTICE 'Added unique constraint: uq_campaign_performance_campaign_date_channel';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add uq_campaign_performance_campaign_date_channel: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Unique constraint uq_campaign_performance_campaign_date_channel already exists';
    END IF;
END $$;

-- Step 4: Create Updated At Trigger Function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Step 5: Add Updated At Triggers (with error handling)
DO $$
BEGIN
    -- Campaigns trigger
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.triggers 
        WHERE trigger_name = 'update_campaigns_updated_at' AND event_object_table = 'campaigns' AND event_object_schema = 'app'
    ) THEN
        BEGIN
            CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns
                FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
            RAISE NOTICE 'Added trigger: update_campaigns_updated_at';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add update_campaigns_updated_at: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Trigger update_campaigns_updated_at already exists';
    END IF;

    -- Campaign Templates trigger
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.triggers 
        WHERE trigger_name = 'update_campaign_templates_updated_at' AND event_object_table = 'campaign_templates' AND event_object_schema = 'app'
    ) THEN
        BEGIN
            CREATE TRIGGER update_campaign_templates_updated_at BEFORE UPDATE ON campaign_templates
                FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
            RAISE NOTICE 'Added trigger: update_campaign_templates_updated_at';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add update_campaign_templates_updated_at: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Trigger update_campaign_templates_updated_at already exists';
    END IF;

    -- Campaign Events trigger
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.triggers 
        WHERE trigger_name = 'update_campaign_events_updated_at' AND event_object_table = 'campaign_events' AND event_object_schema = 'app'
    ) THEN
        BEGIN
            CREATE TRIGGER update_campaign_events_updated_at BEFORE UPDATE ON campaign_events
                FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
            RAISE NOTICE 'Added trigger: update_campaign_events_updated_at';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add update_campaign_events_updated_at: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Trigger update_campaign_events_updated_at already exists';
    END IF;

    -- Campaign Assets trigger
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.triggers 
        WHERE trigger_name = 'update_campaign_assets_updated_at' AND event_object_table = 'campaign_assets' AND event_object_schema = 'app'
    ) THEN
        BEGIN
            CREATE TRIGGER update_campaign_assets_updated_at BEFORE UPDATE ON campaign_assets
                FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
            RAISE NOTICE 'Added trigger: update_campaign_assets_updated_at';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add update_campaign_assets_updated_at: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Trigger update_campaign_assets_updated_at already exists';
    END IF;

    -- Campaign Sequences trigger
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.triggers 
        WHERE trigger_name = 'update_campaign_sequences_updated_at' AND event_object_table = 'campaign_sequences' AND event_object_schema = 'app'
    ) THEN
        BEGIN
            CREATE TRIGGER update_campaign_sequences_updated_at BEFORE UPDATE ON campaign_sequences
                FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
            RAISE NOTICE 'Added trigger: update_campaign_sequences_updated_at';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add update_campaign_sequences_updated_at: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Trigger update_campaign_sequences_updated_at already exists';
    END IF;
END $$;

-- Step 6: Add Missing Columns (with error handling)
DO $$
BEGIN
    -- Add credits_used column to campaigns
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'campaigns' AND column_name = 'credits_used' AND table_schema = 'app'
    ) THEN
        BEGIN
            ALTER TABLE campaigns ADD COLUMN credits_used jsonb DEFAULT '{}'::jsonb;
            RAISE NOTICE 'Added column: campaigns.credits_used';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Failed to add campaigns.credits_used: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE 'Column campaigns.credits_used already exists';
    END IF;
END $$;

-- Step 7: Final Verification
DO $$
DECLARE
    fk_count INTEGER;
    index_count INTEGER;
    trigger_count INTEGER;
BEGIN
    -- Count foreign keys
    SELECT COUNT(*) INTO fk_count
    FROM information_schema.table_constraints 
    WHERE constraint_type = 'FOREIGN KEY' 
    AND table_schema = 'app'
    AND table_name IN ('campaigns', 'campaign_templates', 'campaign_events', 'campaign_links', 'campaign_assets', 'campaign_sequences', 'campaign_performance', 'campaign_analytics');

    -- Count indexes
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes 
    WHERE schemaname = 'app'
    AND tablename IN ('campaigns', 'campaign_templates', 'campaign_events', 'campaign_links', 'campaign_assets', 'campaign_sequences', 'campaign_performance', 'campaign_analytics');

    -- Count triggers
    SELECT COUNT(*) INTO trigger_count
    FROM information_schema.triggers 
    WHERE event_object_schema = 'app'
    AND event_object_table IN ('campaigns', 'campaign_templates', 'campaign_events', 'campaign_assets', 'campaign_sequences');

    RAISE NOTICE '=== MIGRATION COMPLETED ===';
    RAISE NOTICE 'Foreign Keys: %', fk_count;
    RAISE NOTICE 'Indexes: %', index_count;
    RAISE NOTICE 'Triggers: %', trigger_count;
    RAISE NOTICE 'Campaign system is now optimized!';
END $$;
