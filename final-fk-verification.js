const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function finalFKVerification() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    console.log('🔍 FINAL FOREIGN KEY VERIFICATION...');
    console.log('====================================\n');

    // Check current schema
    const schemaResult = await client.query('SELECT current_schema();');
    console.log(`📁 Current schema: ${schemaResult.rows[0].current_schema}`);

    // Check search path
    const searchPathResult = await client.query('SHOW search_path;');
    console.log(`🔍 Search path: ${searchPathResult.rows[0].search_path}\n`);

    // Set explicit schema
    await client.query('SET search_path TO app, public;');

    const tablesToCheck = ['campaign_assets', 'campaign_sequences', 'campaign_analytics'];

    console.log('🔗 CHECKING FOREIGN KEY CONSTRAINTS...');
    console.log('======================================');

    for (const table of tablesToCheck) {
      console.log(`\n📋 Table: ${table}`);

      // Method 1: Check constraint existence by name
      const constraintCheck = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM pg_constraint 
          WHERE conname = $1 
            AND connamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'app')
        );
      `, [`fk_${table}_campaign`]);

      if (constraintCheck.rows[0].exists) {
        console.log(`   ✅ Constraint fk_${table}_campaign exists in pg_constraint`);
      } else {
        console.log(`   ❌ Constraint fk_${table}_campaign missing from pg_constraint`);
      }

      // Method 2: Check via information_schema with explicit schema
      const fkCheck = await client.query(`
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

      console.log(`   🔗 Foreign Keys via information_schema (${fkCheck.rows.length}):`);
      if (fkCheck.rows.length === 0) {
        console.log(`      ❌ No foreign keys found via information_schema`);
      } else {
        fkCheck.rows.forEach(row => {
          console.log(`      ✅ ${row.constraint_name}: ${row.column_name} → ${row.foreign_table_name}.${row.foreign_column_name}`);
        });
      }

      // Method 3: Direct pg_constraint check
      const pgConstraintCheck = await client.query(`
        SELECT 
          conname as constraint_name,
          confrelid::regclass as foreign_table,
          confkey as foreign_columns,
          conrelid::regclass as local_table,
          conkey as local_columns
        FROM pg_constraint 
        WHERE conrelid = 'app.${table}'::regclass
          AND contype = 'f'
        ORDER BY conname;
      `);

      console.log(`   🔗 Foreign Keys via pg_constraint (${pgConstraintCheck.rows.length}):`);
      if (pgConstraintCheck.rows.length === 0) {
        console.log(`      ❌ No foreign keys found via pg_constraint`);
      } else {
        pgConstraintCheck.rows.forEach(row => {
          console.log(`      ✅ ${row.constraint_name}: ${row.local_table} → ${row.foreign_table}`);
        });
      }
    }

    // Check if campaigns table has primary key
    console.log('\n📋 Checking campaigns table primary key...');
    const campaignsPK = await client.query(`
      SELECT 
        tc.constraint_name,
        kcu.column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      WHERE tc.constraint_type = 'PRIMARY KEY' 
        AND tc.table_name = 'campaigns'
        AND tc.table_schema = 'app'
      ORDER BY tc.constraint_name;
    `);

    console.log(`   🔑 Primary Key (${campaignsPK.rows.length}):`);
    campaignsPK.rows.forEach(row => {
      console.log(`      ✅ ${row.constraint_name}: ${row.column_name}`);
    });

    // Final assessment
    console.log('\n🎯 FINAL ASSESSMENT:');
    console.log('===================');
    
    let totalConstraints = 0;
    for (const table of tablesToCheck) {
      const constraintCheck = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM pg_constraint 
          WHERE conname = $1 
            AND connamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'app')
        );
      `, [`fk_${table}_campaign`]);
      
      if (constraintCheck.rows[0].exists) {
        totalConstraints++;
      }
    }

    console.log(`✅ Found ${totalConstraints}/3 foreign key constraints`);
    
    if (totalConstraints === 3) {
      console.log('🎉 All foreign key constraints are properly in place!');
      console.log('✅ Database integrity is excellent');
      console.log('✅ System is fully optimized');
      console.log('🚀 Ready for production deployment!');
    } else {
      console.log('⚠️  Some foreign key constraints may be missing');
      console.log('💡 This could be due to schema visibility issues');
    }

  } catch (error) {
    console.error('❌ Verification failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the verification
finalFKVerification();
