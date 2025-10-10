const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function viewCompleteSchema() {
  try {
    console.log('📊 COMPLETE BIZ365 APP SCHEMA\n');
    console.log('=' * 60);
    
    // Get all tables in app schema
    const tablesResult = await pool.query(`
      SELECT 
        t.table_name,
        t.table_type,
        obj_description(c.oid) as table_comment,
        COUNT(col.column_name) as column_count
      FROM information_schema.tables t
      LEFT JOIN pg_class c ON c.relname = t.table_name
      LEFT JOIN information_schema.columns col ON col.table_name = t.table_name AND col.table_schema = 'app'
      WHERE t.table_schema = 'app' AND t.table_type = 'BASE TABLE'
      GROUP BY t.table_name, t.table_type, c.oid
      ORDER BY t.table_name
    `);

    console.log(`\n🗂️  TOTAL TABLES: ${tablesResult.rows.length}\n`);

    for (const table of tablesResult.rows) {
      console.log(`\n📋 TABLE: ${table.table_name.toUpperCase()}`);
      console.log(`   Type: ${table.table_type}`);
      console.log(`   Columns: ${table.column_count}`);
      if (table.table_comment) {
        console.log(`   Comment: ${table.table_comment}`);
      }
      console.log(`   ${'─'.repeat(50)}`);

      // Get columns for this table
      const columnsResult = await pool.query(`
        SELECT 
          column_name,
          data_type,
          is_nullable,
          column_default,
          character_maximum_length,
          numeric_precision,
          numeric_scale
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = $1
        ORDER BY ordinal_position
      `, [table.table_name]);

      columnsResult.rows.forEach(col => {
        let type = col.data_type;
        if (col.character_maximum_length) {
          type += `(${col.character_maximum_length})`;
        } else if (col.numeric_precision && col.numeric_scale) {
          type += `(${col.numeric_precision},${col.numeric_scale})`;
        } else if (col.numeric_precision) {
          type += `(${col.numeric_precision})`;
        }
        
        const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
        const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
        
        console.log(`   📌 ${col.column_name}: ${type} ${nullable}${defaultVal}`);
      });

      // Get foreign key relationships
      const fkResult = await pool.query(`
        SELECT 
          kcu.column_name,
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name,
          tc.constraint_name
        FROM information_schema.table_constraints AS tc 
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY' 
          AND tc.table_schema = 'app'
          AND tc.table_name = $1
      `, [table.table_name]);

      if (fkResult.rows.length > 0) {
        console.log(`   🔗 FOREIGN KEYS:`);
        fkResult.rows.forEach(fk => {
          console.log(`      ${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}`);
        });
      }

      // Get indexes
      const indexResult = await pool.query(`
        SELECT 
          indexname,
          indexdef
        FROM pg_indexes 
        WHERE schemaname = 'app' AND tablename = $1
        ORDER BY indexname
      `, [table.table_name]);

      if (indexResult.rows.length > 0) {
        console.log(`   📊 INDEXES:`);
        indexResult.rows.forEach(idx => {
          console.log(`      ${idx.indexname}`);
        });
      }

      // Get row count
      try {
        const countResult = await pool.query(`SELECT COUNT(*) as count FROM app.${table.table_name}`);
        console.log(`   📈 ROWS: ${countResult.rows[0].count}`);
      } catch (error) {
        console.log(`   📈 ROWS: Unable to count (permission issue)`);
      }
    }

    // Get all sequences
    console.log(`\n\n🔢 SEQUENCES:`);
    const sequencesResult = await pool.query(`
      SELECT sequence_name, data_type, start_value, minimum_value, maximum_value, increment
      FROM information_schema.sequences 
      WHERE sequence_schema = 'app'
      ORDER BY sequence_name
    `);

    sequencesResult.rows.forEach(seq => {
      console.log(`   📌 ${seq.sequence_name}: ${seq.data_type} (${seq.start_value} → ${seq.maximum_value}, +${seq.increment})`);
    });

    // Get all functions
    console.log(`\n\n⚙️  FUNCTIONS:`);
    const functionsResult = await pool.query(`
      SELECT 
        routine_name,
        routine_type,
        data_type as return_type
      FROM information_schema.routines 
      WHERE routine_schema = 'app'
      ORDER BY routine_name
    `);

    functionsResult.rows.forEach(func => {
      console.log(`   📌 ${func.routine_name}(): ${func.return_type} (${func.routine_type})`);
    });

    // Get all triggers
    console.log(`\n\n🎯 TRIGGERS:`);
    const triggersResult = await pool.query(`
      SELECT 
        trigger_name,
        event_object_table,
        action_timing,
        event_manipulation,
        action_statement
      FROM information_schema.triggers 
      WHERE trigger_schema = 'app'
      ORDER BY event_object_table, trigger_name
    `);

    triggersResult.rows.forEach(trigger => {
      console.log(`   📌 ${trigger.trigger_name} on ${trigger.event_object_table} (${trigger.action_timing} ${trigger.event_manipulation})`);
    });

    // Summary statistics
    console.log(`\n\n📊 SCHEMA SUMMARY:`);
    console.log(`   📋 Total Tables: ${tablesResult.rows.length}`);
    console.log(`   🔢 Total Sequences: ${sequencesResult.rows.length}`);
    console.log(`   ⚙️  Total Functions: ${functionsResult.rows.length}`);
    console.log(`   🎯 Total Triggers: ${triggersResult.rows.length}`);

    // Get total columns across all tables
    const totalColumnsResult = await pool.query(`
      SELECT COUNT(*) as total_columns
      FROM information_schema.columns 
      WHERE table_schema = 'app'
    `);
    console.log(`   📌 Total Columns: ${totalColumnsResult.rows[0].total_columns}`);

    console.log(`\n${'='.repeat(60)}`);
    console.log('✅ Schema analysis complete!');

  } catch (error) {
    console.error('❌ Error viewing schema:', error.message);
  } finally {
    await pool.end();
  }
}

viewCompleteSchema();
