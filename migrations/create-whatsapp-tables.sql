-- WhatsApp Chat Tables
-- Unified inbox for two-way WhatsApp messaging with consent management

-- WhatsApp Configuration per organization
CREATE TABLE IF NOT EXISTS app.whatsapp_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL UNIQUE REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    -- Provider Configuration
    provider VARCHAR(50) NOT NULL CHECK (provider IN ('twilio', 'waba', 'bsp')), -- WABA = WhatsApp Business API
    api_key TEXT,
    api_secret TEXT,
    phone_number VARCHAR(20) NOT NULL, -- WhatsApp Business Phone Number
    sender_id VARCHAR(50),
    webhook_url TEXT,
    
    -- Settings
    business_profile JSONB, -- {"name": "...", "description": "...", "logo_url": "..."}
    auto_reply_enabled BOOLEAN DEFAULT false,
    auto_reply_message TEXT,
    business_hours JSONB, -- {"monday": {"open": "09:00", "close": "18:00"}, ...}
    
    -- Status
    status VARCHAR(50) DEFAULT 'inactive' CHECK (status IN ('active', 'inactive', 'suspended')),
    verified BOOLEAN DEFAULT false,
    verified_at TIMESTAMPTZ,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat Threads (conversations with customers)
CREATE TABLE IF NOT EXISTS app.chat_threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES app.customers(id) ON DELETE CASCADE,
    
    -- Thread Details
    customer_phone VARCHAR(20) NOT NULL,
    customer_name VARCHAR(255),
    
    -- Status
    status VARCHAR(50) DEFAULT 'unread' CHECK (status IN ('unread', 'in_progress', 'resolved', 'archived')),
    priority VARCHAR(50) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    
    -- Assignment
    assigned_to UUID REFERENCES app.users(id),
    assigned_at TIMESTAMPTZ,
    
    -- Session Window (WhatsApp 24-hour rule)
    last_message_at TIMESTAMPTZ DEFAULT NOW(),
    session_expires_at TIMESTAMPTZ,
    session_active BOOLEAN DEFAULT true,
    
    -- Consent Management
    consent_status VARCHAR(50) DEFAULT 'pending' CHECK (consent_status IN ('opted_in', 'opted_out', 'pending')),
    consent_source VARCHAR(100), -- 'website_form', 'sms_optin', 'manual', etc.
    consent_timestamp TIMESTAMPTZ,
    
    -- Counters
    message_count INTEGER DEFAULT 0,
    unread_count INTEGER DEFAULT 0,
    
    -- Tags
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    
    -- Metadata
    first_message_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- WhatsApp Templates (HSM - Highly Structured Messages)
CREATE TABLE IF NOT EXISTS app.whatsapp_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    -- Template Details
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('marketing', 'transactional', 'otp', 'alert', 'greeting', 'support')),
    language VARCHAR(10) DEFAULT 'en',
    
    content TEXT NOT NULL, -- Template text with {{variables}}
    header_text TEXT,
    footer_text TEXT,
    
    -- Variables
    variables TEXT[] DEFAULT ARRAY[]::TEXT[], -- ['customer_name', 'order_id', etc.]
    
    -- Media (optional)
    header_type VARCHAR(50) CHECK (header_type IN ('text', 'image', 'video', 'document')),
    media_url TEXT,
    
    -- Buttons (optional)
    buttons JSONB, -- [{"type": "url", "text": "Visit", "url": "https://..."}, ...]
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'rejected')),
    approval_status VARCHAR(50),
    approved_at TIMESTAMPTZ,
    rejected_reason TEXT,
    
    -- Usage Stats
    usage_count INTEGER DEFAULT 0,
    last_used_at TIMESTAMPTZ,
    
    -- External ID (from WhatsApp)
    whatsapp_template_id VARCHAR(255),
    
    -- Metadata
    created_by UUID REFERENCES app.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, name, language)
);

-- Chat Messages (individual messages in threads)
CREATE TABLE IF NOT EXISTS app.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    thread_id UUID NOT NULL REFERENCES app.chat_threads(id) ON DELETE CASCADE,
    
    -- Message Details
    sender_type VARCHAR(50) NOT NULL CHECK (sender_type IN ('customer', 'agent', 'system', 'template')),
    sender_id UUID REFERENCES app.users(id), -- NULL if customer or system
    
    content TEXT NOT NULL,
    message_type VARCHAR(50) DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'document', 'audio', 'video', 'template', 'location')),
    
    -- Attachments
    media_url TEXT,
    media_type VARCHAR(50),
    media_size INTEGER,
    thumbnail_url TEXT,
    
    -- Template Message (if applicable)
    template_id UUID REFERENCES app.whatsapp_templates(id),
    template_name VARCHAR(255),
    template_variables JSONB,
    
    -- Status
    status VARCHAR(50) DEFAULT 'sent' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    failed_reason TEXT,
    
    -- External IDs (from WhatsApp)
    whatsapp_message_id VARCHAR(255),
    
    -- Metadata
    sent_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Quick Replies (saved responses)
CREATE TABLE IF NOT EXISTS app.quick_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    shortcut VARCHAR(50) NOT NULL, -- e.g., '/hello', '/order'
    content TEXT NOT NULL,
    category VARCHAR(100),
    
    usage_count INTEGER DEFAULT 0,
    
    created_by UUID REFERENCES app.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, shortcut)
);

-- Chat Analytics (aggregated data)
CREATE TABLE IF NOT EXISTS app.chat_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
    
    date DATE NOT NULL,
    
    -- Metrics
    total_messages INTEGER DEFAULT 0,
    inbound_messages INTEGER DEFAULT 0,
    outbound_messages INTEGER DEFAULT 0,
    template_messages INTEGER DEFAULT 0,
    
    new_threads INTEGER DEFAULT 0,
    resolved_threads INTEGER DEFAULT 0,
    
    avg_first_response_time INTEGER, -- in seconds
    avg_resolution_time INTEGER, -- in seconds
    
    -- Quality Metrics
    customer_satisfaction_score DECIMAL(3, 2),
    response_rate DECIMAL(5, 2),
    resolution_rate DECIMAL(5, 2),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, date)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_whatsapp_config_org ON app.whatsapp_config(organization_id);
CREATE INDEX IF NOT EXISTS idx_chat_threads_org ON app.chat_threads(organization_id);
CREATE INDEX IF NOT EXISTS idx_chat_threads_customer ON app.chat_threads(customer_id);
CREATE INDEX IF NOT EXISTS idx_chat_threads_status ON app.chat_threads(status);
CREATE INDEX IF NOT EXISTS idx_chat_threads_assigned ON app.chat_threads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_chat_threads_session ON app.chat_threads(session_active, session_expires_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON app.chat_messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON app.chat_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_templates_org ON app.whatsapp_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_templates_status ON app.whatsapp_templates(status);
CREATE INDEX IF NOT EXISTS idx_quick_replies_org ON app.quick_replies(organization_id);
CREATE INDEX IF NOT EXISTS idx_chat_analytics_org_date ON app.chat_analytics(organization_id, date DESC);

-- Update timestamps trigger
DROP TRIGGER IF EXISTS whatsapp_config_updated_at ON app.whatsapp_config;

CREATE TRIGGER whatsapp_config_updated_at
    BEFORE UPDATE ON app.whatsapp_config
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

DROP TRIGGER IF EXISTS chat_threads_updated_at ON app.chat_threads;

CREATE TRIGGER chat_threads_updated_at
    BEFORE UPDATE ON app.chat_threads
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

DROP TRIGGER IF EXISTS whatsapp_templates_updated_at ON app.whatsapp_templates;

CREATE TRIGGER whatsapp_templates_updated_at
    BEFORE UPDATE ON app.whatsapp_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();

DROP TRIGGER IF EXISTS quick_replies_updated_at ON app.quick_replies;

CREATE TRIGGER quick_replies_updated_at
    BEFORE UPDATE ON app.quick_replies
    FOR EACH ROW
    EXECUTE FUNCTION update_membership_updated_at();
