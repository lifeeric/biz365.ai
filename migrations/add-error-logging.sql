-- Add error logging and telemetry
-- Migration for Task 7: Error handling & telemetry

-- Drop existing oauth_errors table if it exists (it has wrong schema)
DROP TABLE IF EXISTS app.oauth_errors;

-- Create oauth_errors table for structured error logging
CREATE TABLE app.oauth_errors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    correlation_id VARCHAR(36) NOT NULL,
    error_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    user_id UUID REFERENCES app.users(id) ON DELETE SET NULL,
    session_id VARCHAR(255),
    user_agent TEXT,
    ip_address INET,
    request_path VARCHAR(500),
    request_method VARCHAR(10),
    error_type VARCHAR(50) NOT NULL,
    error_message TEXT NOT NULL,
    stack_trace TEXT,
    additional_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
DO $$
BEGIN
    -- Create index on oauth_errors.correlation_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_errors' AND indexname = 'idx_oauth_errors_correlation_id') THEN
        CREATE INDEX idx_oauth_errors_correlation_id ON app.oauth_errors(correlation_id);
    END IF;
    
    -- Create index on oauth_errors.error_timestamp if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_errors' AND indexname = 'idx_oauth_errors_timestamp') THEN
        CREATE INDEX idx_oauth_errors_timestamp ON app.oauth_errors(error_timestamp);
    END IF;
    
    -- Create index on oauth_errors.error_type if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_errors' AND indexname = 'idx_oauth_errors_error_type') THEN
        CREATE INDEX idx_oauth_errors_error_type ON app.oauth_errors(error_type);
    END IF;
    
    -- Create index on oauth_errors.user_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_errors' AND indexname = 'idx_oauth_errors_user_id') THEN
        CREATE INDEX idx_oauth_errors_user_id ON app.oauth_errors(user_id);
    END IF;
    
    -- Create composite index for error statistics if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'app' AND tablename = 'oauth_errors' AND indexname = 'idx_oauth_errors_stats') THEN
        CREATE INDEX idx_oauth_errors_stats ON app.oauth_errors(error_timestamp, error_type, user_id);
    END IF;
END $$;

-- Create function to get error statistics
CREATE OR REPLACE FUNCTION app.get_oauth_error_statistics(hours_back INTEGER DEFAULT 24)
RETURNS TABLE(
    total_errors BIGINT,
    errors_by_type JSONB,
    errors_by_hour JSONB,
    top_errors JSONB
) AS $$
DECLARE
    since_timestamp TIMESTAMP WITH TIME ZONE;
BEGIN
    since_timestamp := NOW() - (hours_back || ' hours')::INTERVAL;
    
    RETURN QUERY
    WITH error_counts AS (
        SELECT 
            COUNT(*) as total,
            jsonb_object_agg(error_type, type_count) as by_type,
            jsonb_agg(
                jsonb_build_object(
                    'hour', hour_trunc,
                    'count', hour_count
                ) ORDER BY hour_trunc DESC
            ) as by_hour,
            jsonb_agg(
                jsonb_build_object(
                    'error_type', error_type,
                    'count', type_count,
                    'last_occurrence', last_occurrence
                ) ORDER BY type_count DESC
            ) as top_errors
        FROM (
            SELECT 
                error_type,
                COUNT(*) as type_count,
                MAX(error_timestamp) as last_occurrence
            FROM app.oauth_errors 
            WHERE error_timestamp >= since_timestamp
            GROUP BY error_type
        ) type_stats
        CROSS JOIN (
            SELECT 
                DATE_TRUNC('hour', error_timestamp) as hour_trunc,
                COUNT(*) as hour_count
            FROM app.oauth_errors 
            WHERE error_timestamp >= since_timestamp
            GROUP BY DATE_TRUNC('hour', error_timestamp)
        ) hour_stats
    )
    SELECT 
        COALESCE(error_counts.total, 0) as total_errors,
        COALESCE(error_counts.by_type, '{}'::jsonb) as errors_by_type,
        COALESCE(error_counts.by_hour, '[]'::jsonb) as errors_by_hour,
        COALESCE(error_counts.top_errors, '[]'::jsonb) as top_errors
    FROM error_counts;
END;
$$ LANGUAGE plpgsql;

-- Create function to clean up old error logs
CREATE OR REPLACE FUNCTION app.cleanup_old_oauth_errors(days_back INTEGER DEFAULT 30)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
    cutoff_timestamp TIMESTAMP WITH TIME ZONE;
BEGIN
    cutoff_timestamp := NOW() - (days_back || ' days')::INTERVAL;
    
    DELETE FROM app.oauth_errors 
    WHERE error_timestamp < cutoff_timestamp;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to get error details by correlation ID
CREATE OR REPLACE FUNCTION app.get_error_by_correlation_id(correlation_id_param VARCHAR(36))
RETURNS TABLE(
    id UUID,
    correlation_id VARCHAR(36),
    error_timestamp TIMESTAMP WITH TIME ZONE,
    user_id UUID,
    session_id VARCHAR(255),
    user_agent TEXT,
    ip_address INET,
    request_path VARCHAR(500),
    request_method VARCHAR(10),
    error_type VARCHAR(50),
    error_message TEXT,
    stack_trace TEXT,
    additional_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        oe.id,
        oe.correlation_id,
        oe.error_timestamp,
        oe.user_id,
        oe.session_id,
        oe.user_agent,
        oe.ip_address,
        oe.request_path,
        oe.request_method,
        oe.error_type,
        oe.error_message,
        oe.stack_trace,
        oe.additional_data,
        oe.created_at
    FROM app.oauth_errors oe
    WHERE oe.correlation_id = correlation_id_param
    ORDER BY oe.error_timestamp DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- Create function to get recent errors for a user
CREATE OR REPLACE FUNCTION app.get_user_recent_errors(user_id_param UUID, limit_count INTEGER DEFAULT 50)
RETURNS TABLE(
    correlation_id VARCHAR(36),
    error_timestamp TIMESTAMP WITH TIME ZONE,
    error_type VARCHAR(50),
    error_message TEXT,
    request_path VARCHAR(500)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        oe.correlation_id,
        oe.error_timestamp,
        oe.error_type,
        oe.error_message,
        oe.request_path
    FROM app.oauth_errors oe
    WHERE oe.user_id = user_id_param
    ORDER BY oe.error_timestamp DESC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql;

-- Add comments for documentation
COMMENT ON TABLE app.oauth_errors IS 'Structured error logging for OAuth and authentication flows';
COMMENT ON COLUMN app.oauth_errors.correlation_id IS 'Unique identifier for tracking related requests';
COMMENT ON COLUMN app.oauth_errors.error_type IS 'Standardized error type (state_mismatch, nonce_mismatch, etc.)';
COMMENT ON COLUMN app.oauth_errors.additional_data IS 'Additional context data in JSON format';
COMMENT ON COLUMN app.oauth_errors.stack_trace IS 'Full stack trace for debugging';

COMMENT ON FUNCTION app.get_oauth_error_statistics IS 'Get error statistics for monitoring and alerting';
COMMENT ON FUNCTION app.cleanup_old_oauth_errors IS 'Clean up old error logs to manage storage';
COMMENT ON FUNCTION app.get_error_by_correlation_id IS 'Get detailed error information by correlation ID';
COMMENT ON FUNCTION app.get_user_recent_errors IS 'Get recent errors for a specific user';