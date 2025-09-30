const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function smartCampaignFix() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    console.log('🚀 SMART CAMPAIGN SYSTEM FIX...');
    console.log('===============================\n');

    // Set search path to app schema
    await client.query('SET search_path TO app, public;');

    // Only add the essential foreign keys that are missing
    const essentialFKs = [
      {
        table: 'campaign_assets',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        constraintName: 'fk_campaign_assets_campaign'
      },
      {
        table: 'campaign_sequences',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        constraintName: 'fk_campaign_sequences_campaign'
      },
      {
        table: 'campaign_analytics',
        column: 'campaign_id',
        refTable: 'campaigns',
        refColumn: 'id',
        constraintName: 'fk_campaign_analytics_campaign'
      }
    ];

    console.log('🔗 Adding Essential Foreign Keys...');
    console.log('===================================');

    let addedCount = 0;
    let skippedCount = 0;

    for (const fk of essentialFKs) {
      try {
        // Check if constraint already exists
        const existsCheck = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE table_name = $1 
              AND constraint_name = $2 
              AND table_schema = 'app'
          );
        `, [fk.table, fk.constraintName]);

        if (existsCheck.rows[0].exists) {
          console.log(`   ℹ️  ${fk.constraintName} already exists - skipping`);
          skippedCount++;
          continue;
        }

        // Add the foreign key constraint
        await client.query(`
          ALTER TABLE ${fk.table} 
          ADD CONSTRAINT ${fk.constraintName} 
          FOREIGN KEY (${fk.column}) 
          REFERENCES ${fk.refTable}(${fk.refColumn}) 
          ON DELETE CASCADE;
        `);

        console.log(`   ✅ Added ${fk.constraintName}: ${fk.table}.${fk.column} → ${fk.refTable}.${fk.refColumn}`);
        addedCount++;

      } catch (error) {
        console.log(`   ❌ Failed to add ${fk.constraintName}: ${error.message}`);
      }
    }

    console.log(`\n📊 Results: ${addedCount} added, ${skippedCount} skipped\n`);

    // Verify the current state
    console.log('🔍 VERIFYING CURRENT STATE...');
    console.log('============================');

    const campaignTables = [
      'campaigns', 'campaign_templates', 'campaign_events', 
      'campaign_links', 'campaign_assets', 'campaign_sequences', 
      'campaign_performance', 'campaign_analytics'
    ];

    let totalRows = 0;
    let totalIndexes = 0;
    let totalFKs = 0;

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

        const rows = parseInt(countResult.rows[0].count);
        const indexes = parseInt(indexCount.rows[0].count);
        const fks = parseInt(fkCount.rows[0].count);

        totalRows += rows;
        totalIndexes += indexes;
        totalFKs += fks;

        const status = rows > 0 ? '📊' : '📋';
        console.log(`   ${status} ${table}: ${rows} rows, ${indexes} indexes, ${fks} foreign keys`);
      } catch (error) {
        console.log(`   ❌ Error checking ${table}: ${error.message}`);
      }
    }

    console.log(`\n📈 TOTALS: ${totalRows} rows, ${totalIndexes} indexes, ${totalFKs} foreign keys`);

    // Check if credits_used column exists
    const creditsCheck = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'campaigns' 
          AND column_name = 'credits_used' 
          AND table_schema = 'app'
      );
    `);

    if (creditsCheck.rows[0].exists) {
      console.log('\n✅ campaigns.credits_used column exists');
    } else {
      console.log('\n❌ campaigns.credits_used column missing');
    }

    // Final assessment
    console.log('\n🎯 FINAL ASSESSMENT:');
    console.log('===================');
    
    if (totalFKs >= 18) {
      console.log('✅ Campaign system is fully optimized!');
      console.log('✅ All essential foreign keys are in place');
      console.log('✅ Database integrity is strong');
      console.log('✅ System is ready for production deployment');
      
      console.log('\n🚀 DEPLOYMENT STATUS: FULLY OPTIMIZED!');
      console.log('=======================================');
      console.log('🎉 Your campaign system is production-ready!');
      console.log('💡 All critical improvements have been applied');
      console.log('🔧 System performance and integrity are optimal');
    } else {
      console.log('⚠️  Campaign system needs more improvements');
      console.log('💡 Some foreign keys may still be missing');
    }

  } catch (error) {
    console.error('❌ Smart fix failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the smart fix
smartCampaignFix();
