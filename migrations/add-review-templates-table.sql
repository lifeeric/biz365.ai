-- Create review_templates table for storing review response templates
CREATE TABLE IF NOT EXISTS app.review_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES app.organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    template_text TEXT NOT NULL,
    category VARCHAR(100) DEFAULT 'general',
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_review_templates_organization_id ON app.review_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_review_templates_category ON app.review_templates(category);
CREATE INDEX IF NOT EXISTS idx_review_templates_is_default ON app.review_templates(is_default);

-- Add RLS policies
ALTER TABLE app.review_templates ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only access their organization's templates or global templates
CREATE POLICY review_templates_org_policy ON app.review_templates
    FOR ALL
    USING (
        organization_id IS NULL OR
        organization_id IN (
            SELECT o.id 
            FROM app.organizations o 
            WHERE o.id = organization_id
        )
    );

-- Add comments
COMMENT ON TABLE app.review_templates IS 'Stores review response templates for Google Business Profile reviews';
COMMENT ON COLUMN app.review_templates.organization_id IS 'Reference to the organization that owns this template (NULL for global templates)';
COMMENT ON COLUMN app.review_templates.name IS 'Human-readable name for the template';
COMMENT ON COLUMN app.review_templates.template_text IS 'The actual template text with placeholders';
COMMENT ON COLUMN app.review_templates.category IS 'Template category (positive, negative, neutral, general)';
COMMENT ON COLUMN app.review_templates.is_default IS 'Whether this is a default template for the organization';

-- Insert default templates
INSERT INTO app.review_templates (organization_id, name, template_text, category, is_default) VALUES
(NULL, 'Thank You - Positive', 'Thank you so much for your wonderful review! We''re thrilled to hear about your positive experience. We look forward to serving you again soon!', 'positive', true),
(NULL, 'Thank You - General', 'Thank you for taking the time to leave us a review. We appreciate your feedback and look forward to serving you again!', 'general', true),
(NULL, 'Apology - Negative', 'We sincerely apologize for not meeting your expectations. Your feedback is important to us, and we''d love the opportunity to make things right. Please contact us directly so we can address your concerns.', 'negative', true),
(NULL, 'Follow-up - Neutral', 'Thank you for your review. We appreciate all feedback as it helps us improve our services. If you have any specific suggestions, we''d love to hear from you!', 'neutral', true);
