console.log('🛠️  CAMPAIGN SYSTEM IMPROVEMENT SQL');
console.log('===================================');
console.log('Run these commands as database owner in schema "app":\n');

console.log('-- 1. FOREIGN KEY CONSTRAINTS');
console.log('-- ===========================');
const foreignKeys = [
  { table: 'campaign_assets', column: 'campaign_id', ref: 'campaigns(id)' },
  { table: 'campaign_links', column: 'campaign_id', ref: 'campaigns(id)' },
  { table: 'campaign_performance', column: 'campaign_id', ref: 'campaigns(id)' },
  { table: 'campaign_sequences', column: 'campaign_id', ref: 'campaigns(id)' },
  { table: 'campaign_analytics', column: 'campaign_id', ref: 'campaigns(id)' },
  { table: 'campaign_templates', column: 'event_id', ref: 'campaign_events(id)' },
  { table: 'campaign_templates', column: 'organization_id', ref: 'organizations(id)' },
  { table: 'campaigns', column: 'organization_id', ref: 'organizations(id)' },
  { table: 'campaigns', column: 'user_id', ref: 'users(id)' }
];

foreignKeys.forEach(fk => {
  const fkName = `fk_${fk.table}_${fk.column.replace('_id', '')}`;
  console.log(`ALTER TABLE ${fk.table} ADD CONSTRAINT ${fkName} FOREIGN KEY (${fk.column}) REFERENCES ${fk.ref} ON DELETE CASCADE;`);
});

console.log('\n-- 2. PERFORMANCE INDEXES');
console.log('-- ======================');
const indexes = [
  { table: 'campaigns', columns: ['organization_id'] },
  { table: 'campaigns', columns: ['user_id'] },
  { table: 'campaigns', columns: ['status'] },
  { table: 'campaigns', columns: ['created_at'] },
  { table: 'campaigns', columns: ['organization_id', 'status'] },
  { table: 'campaign_links', columns: ['campaign_id'] },
  { table: 'campaign_links', columns: ['link_code'] },
  { table: 'campaign_performance', columns: ['campaign_id'] },
  { table: 'campaign_performance', columns: ['campaign_id', 'performance_date'] },
  { table: 'campaign_analytics', columns: ['campaign_id'] },
  { table: 'campaign_analytics', columns: ['campaign_id', 'event_type'] },
  { table: 'campaign_assets', columns: ['campaign_id'] },
  { table: 'campaign_assets', columns: ['campaign_id', 'position'] },
  { table: 'campaign_sequences', columns: ['campaign_id'] },
  { table: 'campaign_sequences', columns: ['campaign_id', 'step_number'] },
  { table: 'campaign_templates', columns: ['organization_id'] },
  { table: 'campaign_templates', columns: ['event_id'] },
  { table: 'campaign_events', columns: ['organization_id'] }
];

indexes.forEach(idx => {
  const indexName = `idx_${idx.table}_${idx.columns.join('_')}`;
  console.log(`CREATE INDEX ${indexName} ON ${idx.table} (${idx.columns.join(', ')});`);
});

console.log('\n-- 3. UNIQUE CONSTRAINTS');
console.log('-- =====================');
console.log('ALTER TABLE campaign_links ADD CONSTRAINT uq_campaign_links_campaign_code UNIQUE (campaign_id, link_code);');
console.log('ALTER TABLE campaign_performance ADD CONSTRAINT uq_campaign_performance_campaign_date_channel UNIQUE (campaign_id, performance_date, channel);');

console.log('\n-- 4. UPDATED AT TRIGGERS');
console.log('-- ======================');
console.log(`
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaign_templates_updated_at BEFORE UPDATE ON campaign_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaign_events_updated_at BEFORE UPDATE ON campaign_events FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaign_assets_updated_at BEFORE UPDATE ON campaign_assets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaign_sequences_updated_at BEFORE UPDATE ON campaign_sequences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`);

console.log('\n-- 5. MISSING COLUMNS');
console.log('-- ==================');
console.log('ALTER TABLE campaigns ADD COLUMN credits_used jsonb DEFAULT \'{}\'::jsonb;');

console.log('\n📋 SUMMARY:');
console.log('===========');
console.log('✅ All campaign tables exist in app schema');
console.log('❌ Missing foreign key constraints (9)');
console.log('❌ Missing performance indexes (18)');
console.log('❌ Missing unique constraints (2)');
console.log('❌ Missing updated_at triggers (5)');
console.log('❌ Missing credits_used column');
console.log('\n💡 Run the SQL above as database owner to complete the setup');
console.log('🔧 This will improve data integrity, performance, and maintainability');
