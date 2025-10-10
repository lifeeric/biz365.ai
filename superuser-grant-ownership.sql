-- SQL commands to be run by SUPERUSER (postgres user) to grant ownership
-- Run these commands as the postgres superuser

-- Grant ownership of QR-related tables to biz365_user
ALTER TABLE app.qr_codes OWNER TO biz365_user;
ALTER TABLE app.qr_scans OWNER TO biz365_user;
ALTER TABLE app.qr_analytics OWNER TO biz365_user;
ALTER TABLE app.qr_templates OWNER TO biz365_user;
ALTER TABLE app.qr_campaigns OWNER TO biz365_user;
ALTER TABLE app.qr_campaign_codes OWNER TO biz365_user;
ALTER TABLE app.qr_insights OWNER TO biz365_user;
ALTER TABLE app.qr_redemptions OWNER TO biz365_user;

-- Grant ownership of Chat-related tables to biz365_user
ALTER TABLE app.chat_threads OWNER TO biz365_user;
ALTER TABLE app.chat_messages OWNER TO biz365_user;
ALTER TABLE app.chat_analytics OWNER TO biz365_user;

-- Grant ownership of WhatsApp-related tables to biz365_user
ALTER TABLE app.whatsapp_config OWNER TO biz365_user;
ALTER TABLE app.whatsapp_templates OWNER TO biz365_user;
ALTER TABLE app.whatsapp_accounts OWNER TO biz365_user;
ALTER TABLE app.whatsapp_messages OWNER TO biz365_user;

-- Grant ownership of Membership-related tables to biz365_user
ALTER TABLE app.membership_plans OWNER TO biz365_user;
ALTER TABLE app.memberships OWNER TO biz365_user;
ALTER TABLE app.membership_transactions OWNER TO biz365_user;
ALTER TABLE app.membership_redemptions OWNER TO biz365_user;

-- Grant ownership of core tables to biz365_user
ALTER TABLE app.organizations OWNER TO biz365_user;
ALTER TABLE app.customers OWNER TO biz365_user;
ALTER TABLE app.users OWNER TO biz365_user;

-- Grant additional privileges
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA app TO biz365_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA app TO biz365_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA app TO biz365_user;

-- Grant schema privileges
GRANT USAGE ON SCHEMA app TO biz365_user;
GRANT CREATE ON SCHEMA app TO biz365_user;

-- Make biz365_user a superuser temporarily (optional - for full control)
-- ALTER USER biz365_user SUPERUSER;

-- Verify ownership after running
SELECT 
    schemaname,
    tablename,
    tableowner
FROM pg_tables 
WHERE schemaname = 'app' 
AND tablename IN (
    'qr_codes', 'qr_scans', 'chat_threads', 'chat_messages',
    'whatsapp_config', 'whatsapp_templates', 'membership_plans', 'memberships',
    'organizations', 'customers', 'users'
)
ORDER BY tablename;
