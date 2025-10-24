-- Migration: Create webhook_events table for Google Business Profile Pub/Sub events
-- Created: 2024-01-30
-- Description: Stores webhook events for audit and debugging purposes

SET search_path TO app, public;

-- Create webhook_events table
CREATE TABLE IF NOT EXISTS webhook_events (
    id SERIAL PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    received_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'processed', 'failed')),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_webhook_events_organization_id ON webhook_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_event_type ON webhook_events(event_type);
CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON webhook_events(status);
CREATE INDEX IF NOT EXISTS idx_webhook_events_received_at ON webhook_events(received_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_processed_at ON webhook_events(processed_at);

-- Create composite index for common queries
CREATE INDEX IF NOT EXISTS idx_webhook_events_org_status ON webhook_events(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_webhook_events_org_type ON webhook_events(organization_id, event_type);

-- Add comments for documentation
COMMENT ON TABLE webhook_events IS 'Stores webhook events from Google Business Profile Pub/Sub for audit and debugging';
COMMENT ON COLUMN webhook_events.organization_id IS 'Organization ID that received the webhook event';
COMMENT ON COLUMN webhook_events.event_type IS 'Type of webhook event (review.created, review.updated, etc.)';
COMMENT ON COLUMN webhook_events.event_data IS 'Full webhook event data in JSON format';
COMMENT ON COLUMN webhook_events.received_at IS 'When the webhook event was received';
COMMENT ON COLUMN webhook_events.processed_at IS 'When the webhook event was processed';
COMMENT ON COLUMN webhook_events.status IS 'Processing status: processing, processed, or failed';
COMMENT ON COLUMN webhook_events.error_message IS 'Error message if processing failed';

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_webhook_events_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_update_webhook_events_updated_at') THEN
        CREATE TRIGGER trigger_update_webhook_events_updated_at
            BEFORE UPDATE ON webhook_events
            FOR EACH ROW
            EXECUTE FUNCTION update_webhook_events_updated_at();
    END IF;
END $$;

-- Create function to clean up old webhook events (older than 30 days)
CREATE OR REPLACE FUNCTION cleanup_old_webhook_events()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM webhook_events 
    WHERE received_at < NOW() - INTERVAL '30 days';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Create a scheduled job to clean up old events (this would need to be set up in your scheduler)
-- Example: SELECT cron.schedule('cleanup-webhook-events', '0 2 * * *', 'SELECT cleanup_old_webhook_events();');

-- Insert sample data for testing (optional)
-- INSERT INTO webhook_events (organization_id, event_type, event_data, status) VALUES
-- ('test-org-1', 'review.created', '{"test": true}', 'processed'),
-- ('test-org-1', 'review.updated', '{"test": true}', 'processed');

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON webhook_events TO your_app_user;
-- GRANT USAGE, SELECT ON SEQUENCE webhook_events_id_seq TO your_app_user;
