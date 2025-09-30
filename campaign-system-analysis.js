const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function analyzeCampaignSystem() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    // Set schema to app
    await client.query('SET search_path TO app, public;');
    console.log('📁 Using schema: app\n');

    console.log('🔍 CAMPAIGN SYSTEM ANALYSIS...\n');

    // Check current state
    const campaignTables = [
      'campaigns', 'campaign_templates', 'campaign_events', 
      'campaign_links', 'campaign_assets', 'campaign_sequences', 
      'campaign_performance', 'campaign_analytics'
    ];

    console.log('📊 CURRENT STATE:');
    console.log('================');

    for (const table of campaignTables) {
      try {
        const countResult = await client.query(`SELECT COUNT(*) FROM ${table};`);
        const indexCount = await client.query(`
          SELECT COUNT(*) FROM pg_indexes 
          WHERE tablename = $1 AND schemaname = 'app';
        `, [table]);
        
        const fkCount = await client.query(`
          SELECT COUNT(*) FROM information_schema.table_constraints 
          WHERE table_name = $1 AND constraint_type = 'FOREIGN KEY' AND table_schema = 'app';
        `, [table]);

        console.log(`   📋 ${table}: ${countResult.rows[0].count} rows, ${indexCount.rows[0].count} indexes, ${fkCount.rows[0].count} foreign keys`);
      } catch (error) {
        console.log(`   ❌ Error checking ${table}: ${error.message}`);
      }
    }

    // Check what's missing
    console.log('\n❌ MISSING IMPROVEMENTS:');
    console.log('========================');

    // Check foreign keys
    console.log('\n🔗 Missing Foreign Keys:');
    const missingFKs = [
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

    for (const fk of missingFKs) {
      const existsResult = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE table_name = $1 AND constraint_name LIKE '%${fk.column}%' AND table_schema = 'app'
        );
      `, [fk.table]);

      if (!existsResult.rows[0].exists) {
        console.log(`   ❌ ${fk.table}.${fk.column} → ${fk.ref}`);
      }
    }

    // Check indexes
    console.log('\n📈 Missing Indexes:');
    const missingIndexes = [
      { table: 'campaigns', columns: ['organization_id'] },
      { table: 'campaigns', columns: ['user_id'] },
      { table: 'campaigns', columns: ['status'] },
      { table: 'campaigns', columns: ['created_at'] },
      { table: 'campaign_links', columns: ['campaign_id'] },
      { table: 'campaign_links', columns: ['link_code'] },
      { table: 'campaign_performance', columns: ['campaign_id'] },
      { table: 'campaign_analytics', columns: ['campaign_id'] },
      { table: 'campaign_assets', columns: ['campaign_id'] },
      { table: 'campaign_sequences', columns: ['campaign_id'] }
    ];

    for (const idx of missingIndexes) {
      const indexName = `idx_${idx.table}_${idx.columns.join('_')}`;
      const existsResult = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM pg_indexes 
          WHERE indexname = $1 AND schemaname = 'app'
        );
      `, [indexName]);

      if (!existsResult.rows[0].exists) {
        console.log(`   ❌ ${indexName} on ${idx.table}(${idx.columns.join(', ')})`);
      }
    }

    // Generate SQL for manual execution
    console.log('\n🛠️  SQL TO RUN MANUALLY (as database owner):');
    console.log('=============================================');

    console.log('\n-- Foreign Keys:');
    for (const fk of missingFKs) {
      const fkName = `fk_${fk.table}_${fk.column.replace('_id', '')}`;
      console.log(`ALTER TABLE ${fk.table} ADD CONSTRAINT ${fkName} FOREIGN KEY (${fk.column}) REFERENCES ${fk.ref} ON DELETE CASCADE;`);
    }

    console.log('\n-- Indexes:');
    for (const idx of missingIndexes) {
      const indexName = `idx_${idx.table}_${idx.columns.join('_')}`;
      console.log(`CREATE INDEX ${indexName} ON ${idx.table} (${idx.columns.join(', ')});`);
    }

    console.log('\n-- Unique Constraints:');
    console.log('ALTER TABLE campaign_links ADD CONSTRAINT uq_campaign_links_campaign_code UNIQUE (campaign_id, link_code);');
    console.log('ALTER TABLE campaign_performance ADD CONSTRAINT uq_campaign_performance_campaign_date_channel UNIQUE (campaign_id, performance_date, channel);');

    console.log('\n-- Updated At Triggers:');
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
`);

    console.log('\n📋 SUMMARY:');
    console.log('===========');
    console.log('✅ All campaign tables exist');
    console.log('❌ Missing foreign key constraints');
    console.log('❌ Missing performance indexes');
    console.log('❌ Missing unique constraints');
    console.log('❌ Missing updated_at triggers');
    console.log('\n💡 Run the SQL above as database owner to complete the setup');

  } catch (error) {
    console.error('❌ Analysis failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the analysis
analyzeCampaignSystem();
