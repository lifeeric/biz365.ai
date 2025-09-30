const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function debugFKCheck() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    await client.query('SET search_path TO app, public;');

    console.log('🔍 DEBUGGING FOREIGN KEY CHECK...');
    console.log('==================================\n');

    const tablesToCheck = ['campaign_assets', 'campaign_sequences', 'campaign_analytics'];

    for (const table of tablesToCheck) {
      console.log(`📋 Checking table: ${table}`);
      console.log('─'.repeat(50));

      // Check if table exists
      const tableExists = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.tables 
          WHERE table_name = $1 AND table_schema = 'app'
        );
      `, [table]);

      if (!tableExists.rows[0].exists) {
        console.log(`   ❌ Table ${table} does not exist`);
        continue;
      }
      console.log(`   ✅ Table ${table} exists`);

      // Check all foreign keys for this table
      const fkResult = await client.query(`
        SELECT 
          tc.constraint_name,
          kcu.column_name,
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY' 
          AND tc.table_name = $1
          AND tc.table_schema = 'app'
        ORDER BY tc.constraint_name;
      `, [table]);

      console.log(`   🔗 Foreign Keys (${fkResult.rows.length}):`);
      if (fkResult.rows.length === 0) {
        console.log(`      ❌ No foreign keys found`);
      } else {
        fkResult.rows.forEach(row => {
          console.log(`      ✅ ${row.constraint_name}: ${row.column_name} → ${row.foreign_table_name}.${row.foreign_column_name}`);
        });
      }

      // Check specific constraint names we're looking for
      const expectedConstraints = [
        `fk_${table}_campaign`,
        `fk_${table}_campaign_id`
      ];

      console.log(`   🎯 Looking for constraints: ${expectedConstraints.join(', ')}`);
      
      for (const constraintName of expectedConstraints) {
        const constraintExists = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE table_name = $1 
              AND constraint_name = $2 
              AND table_schema = 'app'
          );
        `, [table, constraintName]);

        if (constraintExists.rows[0].exists) {
          console.log(`      ✅ ${constraintName} exists`);
        } else {
          console.log(`      ❌ ${constraintName} missing`);
        }
      }

      console.log('');
    }

    // Check campaigns table structure
    console.log('📋 Checking campaigns table structure:');
    console.log('─'.repeat(50));
    
    const campaignsFKs = await client.query(`
      SELECT 
        tc.constraint_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY' 
        AND tc.table_name = 'campaigns'
        AND tc.table_schema = 'app'
      ORDER BY tc.constraint_name;
    `);

    console.log(`   🔗 Campaigns Foreign Keys (${campaignsFKs.rows.length}):`);
    campaignsFKs.rows.forEach(row => {
      console.log(`      ✅ ${row.constraint_name}: ${row.column_name} → ${row.foreign_table_name}.${row.foreign_column_name}`);
    });

    console.log('\n🎯 SUMMARY:');
    console.log('===========');
    console.log('This debug shows the actual foreign key constraints that exist.');
    console.log('The smart check may be looking for specific constraint names that don\'t match.');

  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the debug
debugFKCheck();
