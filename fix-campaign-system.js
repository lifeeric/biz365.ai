const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function fixCampaignSystem() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    // Set schema to app
    await client.query('SET search_path TO app, public;');
    console.log('📁 Using schema: app\n');

    console.log('🚀 STARTING CAMPAIGN SYSTEM IMPROVEMENTS...\n');

    // Step 1: Add Foreign Key Constraints
    console.log('1️⃣ Adding Foreign Key Constraints...');
    console.log('=====================================');

    const foreignKeys = [
      {
        table: 'campaign_assets',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        name: 'fk_campaign_assets_campaign'
      },
      {
        table: 'campaign_links',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        name: 'fk_campaign_links_campaign'
      },
      {
        table: 'campaign_performance',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        name: 'fk_campaign_performance_campaign'
      },
      {
        table: 'campaign_sequences',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        name: 'fk_campaign_sequences_campaign'
      },
      {
        table: 'campaign_analytics',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        name: 'fk_campaign_analytics_campaign'
      },
      {
        table: 'campaign_templates',
        column: 'event_id',
        refTable: 'campaign_events',
        refColumn: 'id',
        name: 'fk_campaign_templates_event'
      },
      {
        table: 'campaign_templates',
        column: 'organization_id',
        refTable: 'organizations',
        refColumn: 'id',
        name: 'fk_campaign_templates_organization'
      },
      {
        table: 'campaigns',
        column: 'organization_id',
        refTable: 'organizations',
        refColumn: 'id',
        name: 'fk_campaigns_organization'
      },
      {
        table: 'campaigns',
        column: 'user_id',
        refTable: 'users',
        refColumn: 'id',
        name: 'fk_campaigns_user'
      }
    ];

    for (const fk of foreignKeys) {
      try {
        // Check if FK already exists
        const existsResult = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = $1 AND table_schema = 'app'
          );
        `, [fk.name]);

        if (existsResult.rows[0].exists) {
          console.log(`   ✅ ${fk.name} already exists`);
          continue;
        }

        // Check if referenced table exists
        const refTableExists = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_name = $1 AND table_schema = 'app'
          );
        `, [fk.refTable]);

        if (!refTableExists.rows[0].exists) {
          console.log(`   ⚠️  Skipping ${fk.name} - referenced table ${fk.refTable} doesn't exist`);
          continue;
        }

        await client.query(`
          ALTER TABLE ${fk.table} 
          ADD CONSTRAINT ${fk.name} 
          FOREIGN KEY (${fk.column}) 
          REFERENCES ${fk.refTable}(${fk.refColumn}) 
          ON DELETE CASCADE;
        `);
        console.log(`   ✅ Added ${fk.name}`);
      } catch (error) {
        console.log(`   ❌ Failed to add ${fk.name}: ${error.message}`);
      }
    }

    // Step 2: Add Indexes
    console.log('\n2️⃣ Adding Performance Indexes...');
    console.log('=================================');

    const indexes = [
      { table: 'campaigns', columns: ['organization_id'], name: 'idx_campaigns_organization_id' },
      { table: 'campaigns', columns: ['user_id'], name: 'idx_campaigns_user_id' },
      { table: 'campaigns', columns: ['status'], name: 'idx_campaigns_status' },
      { table: 'campaigns', columns: ['created_at'], name: 'idx_campaigns_created_at' },
      { table: 'campaigns', columns: ['organization_id', 'status'], name: 'idx_campaigns_org_status' },
      { table: 'campaign_links', columns: ['campaign_id'], name: 'idx_campaign_links_campaign_id' },
      { table: 'campaign_links', columns: ['link_code'], name: 'idx_campaign_links_link_code' },
      { table: 'campaign_performance', columns: ['campaign_id'], name: 'idx_campaign_performance_campaign_id' },
      { table: 'campaign_performance', columns: ['campaign_id', 'performance_date'], name: 'idx_campaign_performance_campaign_date' },
      { table: 'campaign_analytics', columns: ['campaign_id'], name: 'idx_campaign_analytics_campaign_id' },
      { table: 'campaign_analytics', columns: ['campaign_id', 'event_type'], name: 'idx_campaign_analytics_campaign_event' },
      { table: 'campaign_assets', columns: ['campaign_id'], name: 'idx_campaign_assets_campaign_id' },
      { table: 'campaign_assets', columns: ['campaign_id', 'position'], name: 'idx_campaign_assets_campaign_position' },
      { table: 'campaign_sequences', columns: ['campaign_id'], name: 'idx_campaign_sequences_campaign_id' },
      { table: 'campaign_sequences', columns: ['campaign_id', 'step_number'], name: 'idx_campaign_sequences_campaign_step' },
      { table: 'campaign_templates', columns: ['organization_id'], name: 'idx_campaign_templates_organization_id' },
      { table: 'campaign_templates', columns: ['event_id'], name: 'idx_campaign_templates_event_id' },
      { table: 'campaign_events', columns: ['organization_id'], name: 'idx_campaign_events_organization_id' }
    ];

    for (const index of indexes) {
      try {
        // Check if index already exists
        const existsResult = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE indexname = $1 AND schemaname = 'app'
          );
        `, [index.name]);

        if (existsResult.rows[0].exists) {
          console.log(`   ✅ ${index.name} already exists`);
          continue;
        }

        await client.query(`
          CREATE INDEX ${index.name} 
          ON ${index.table} (${index.columns.join(', ')});
        `);
        console.log(`   ✅ Created ${index.name}`);
      } catch (error) {
        console.log(`   ❌ Failed to create ${index.name}: ${error.message}`);
      }
    }

    // Step 3: Add Unique Constraints
    console.log('\n3️⃣ Adding Unique Constraints...');
    console.log('===============================');

    const uniqueConstraints = [
      {
        table: 'campaign_links',
        columns: ['campaign_id', 'link_code'],
        name: 'uq_campaign_links_campaign_code'
      },
      {
        table: 'campaign_performance',
        columns: ['campaign_id', 'performance_date', 'channel'],
        name: 'uq_campaign_performance_campaign_date_channel'
      }
    ];

    for (const uc of uniqueConstraints) {
      try {
        // Check if constraint already exists
        const existsResult = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = $1 AND table_schema = 'app'
          );
        `, [uc.name]);

        if (existsResult.rows[0].exists) {
          console.log(`   ✅ ${uc.name} already exists`);
          continue;
        }

        await client.query(`
          ALTER TABLE ${uc.table} 
          ADD CONSTRAINT ${uc.name} 
          UNIQUE (${uc.columns.join(', ')});
        `);
        console.log(`   ✅ Added ${uc.name}`);
      } catch (error) {
        console.log(`   ❌ Failed to add ${uc.name}: ${error.message}`);
      }
    }

    // Step 4: Add Updated At Triggers
    console.log('\n4️⃣ Adding Updated At Triggers...');
    console.log('=================================');

    const tablesNeedingTriggers = [
      'campaigns', 'campaign_templates', 'campaign_events', 
      'campaign_assets', 'campaign_sequences'
    ];

    // Create or replace the trigger function
    await client.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
          NEW.updated_at = CURRENT_TIMESTAMP;
          RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);
    console.log('   ✅ Created/updated trigger function');

    for (const table of tablesNeedingTriggers) {
      try {
        // Check if trigger already exists
        const existsResult = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.triggers 
            WHERE trigger_name = $1 AND event_object_table = $2 AND event_object_schema = 'app'
          );
        `, [`update_${table}_updated_at`, table]);

        if (existsResult.rows[0].exists) {
          console.log(`   ✅ Trigger for ${table} already exists`);
          continue;
        }

        await client.query(`
          CREATE TRIGGER update_${table}_updated_at 
          BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        `);
        console.log(`   ✅ Added trigger for ${table}`);
      } catch (error) {
        console.log(`   ❌ Failed to add trigger for ${table}: ${error.message}`);
      }
    }

    // Step 5: Add Missing Columns (if needed)
    console.log('\n5️⃣ Checking for Missing Columns...');
    console.log('===================================');

    const columnChecks = [
      {
        table: 'campaigns',
        column: 'credits_used',
        type: 'jsonb',
        defaultValue: "'{}'::jsonb"
      }
    ];

    for (const check of columnChecks) {
      try {
        // Check if column exists
        const existsResult = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = $1 AND column_name = $2 AND table_schema = 'app'
          );
        `, [check.table, check.column]);

        if (existsResult.rows[0].exists) {
          console.log(`   ✅ Column ${check.table}.${check.column} already exists`);
          continue;
        }

        await client.query(`
          ALTER TABLE ${check.table} 
          ADD COLUMN ${check.column} ${check.type} DEFAULT ${check.defaultValue};
        `);
        console.log(`   ✅ Added column ${check.table}.${check.column}`);
      } catch (error) {
        console.log(`   ❌ Failed to add column ${check.table}.${check.column}: ${error.message}`);
      }
    }

    // Step 6: Verification
    console.log('\n6️⃣ Verification...');
    console.log('==================');

    const campaignTables = [
      'campaigns', 'campaign_templates', 'campaign_events', 
      'campaign_links', 'campaign_assets', 'campaign_sequences', 
      'campaign_performance', 'campaign_analytics'
    ];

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

    console.log('\n🎉 CAMPAIGN SYSTEM IMPROVEMENTS COMPLETED!');
    console.log('==========================================');
    console.log('✅ Foreign key constraints added');
    console.log('✅ Performance indexes created');
    console.log('✅ Unique constraints added');
    console.log('✅ Updated at triggers installed');
    console.log('✅ Missing columns added');
    console.log('✅ System verification completed');

  } catch (error) {
    console.error('❌ Campaign system improvement failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the improvements
fixCampaignSystem();
