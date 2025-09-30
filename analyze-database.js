const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function analyzeDatabase() {
  try {
    console.log('=== COMPREHENSIVE DATABASE ANALYSIS ===\n');
    
    // Get all table names
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      ORDER BY table_name
    `);
    
    console.log(`Total Tables: ${tablesResult.rows.length}\n`);
    
    // Analyze each table
    for (const table of tablesResult.rows) {
      const tableName = table.table_name;
      console.log(`\n=== TABLE: ${tableName.toUpperCase()} ===`);
      
      // Get column information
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
        WHERE table_schema = 'app' 
        AND table_name = $1
        ORDER BY ordinal_position
      `, [tableName]);
      
      console.log(`Columns (${columnsResult.rows.length}):`);
      columnsResult.rows.forEach((col, index) => {
        const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
        const length = col.character_maximum_length ? `(${col.character_maximum_length})` : '';
        const precision = col.numeric_precision ? `(${col.numeric_precision}${col.numeric_scale ? ',' + col.numeric_scale : ''})` : '';
        const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
        
        console.log(`  ${index + 1}. ${col.column_name}: ${col.data_type}${length}${precision} ${nullable}${defaultVal}`);
      });
      
      // Get primary keys
      const pkResult = await pool.query(`
        SELECT column_name
        FROM information_schema.key_column_usage
        WHERE table_schema = 'app' 
        AND table_name = $1
        AND constraint_name IN (
          SELECT constraint_name
          FROM information_schema.table_constraints
          WHERE table_schema = 'app'
          AND table_name = $1
          AND constraint_type = 'PRIMARY KEY'
        )
        ORDER BY ordinal_position
      `, [tableName]);
      
      if (pkResult.rows.length > 0) {
        console.log(`Primary Keys: ${pkResult.rows.map(r => r.column_name).join(', ')}`);
      }
      
      // Get foreign keys
      const fkResult = await pool.query(`
        SELECT 
          kcu.column_name,
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name
        FROM information_schema.key_column_usage AS kcu
        JOIN information_schema.referential_constraints AS rc
          ON kcu.constraint_name = rc.constraint_name
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = rc.constraint_name
        WHERE kcu.table_schema = 'app'
        AND kcu.table_name = $1
      `, [tableName]);
      
      if (fkResult.rows.length > 0) {
        console.log('Foreign Keys:');
        fkResult.rows.forEach(fk => {
          console.log(`  - ${fk.column_name} -> ${fk.foreign_table_name}.${fk.foreign_column_name}`);
        });
      }
      
      // Get indexes
      const indexResult = await pool.query(`
        SELECT indexname, indexdef
        FROM pg_indexes
        WHERE schemaname = 'app'
        AND tablename = $1
        ORDER BY indexname
      `, [tableName]);
      
      if (indexResult.rows.length > 0) {
        console.log(`Indexes (${indexResult.rows.length}):`);
        indexResult.rows.forEach(idx => {
          console.log(`  - ${idx.indexname}`);
        });
      }
    }
    
    // Check for campaign-related tables specifically
    console.log('\n\n=== CAMPAIGN SYSTEM ANALYSIS ===');
    const campaignTables = tablesResult.rows.filter(row => 
      row.table_name.includes('campaign') || 
      row.table_name.includes('credit') || 
      row.table_name.includes('segment') ||
      row.table_name.includes('subscription')
    );
    
    if (campaignTables.length > 0) {
      console.log('Campaign-related tables found:');
      campaignTables.forEach(table => {
        console.log(`✓ ${table.table_name}`);
      });
    } else {
      console.log('❌ No campaign-related tables found!');
      console.log('Expected tables: campaigns, user_credits, credit_transactions, customer_segments, campaign_events, campaign_templates, campaign_links, admin_campaign_management');
    }
    
    // Check for missing critical tables
    const expectedTables = [
      'campaigns', 'user_credits', 'credit_transactions', 'customer_segments',
      'campaign_events', 'campaign_templates', 'campaign_links', 
      'admin_campaign_management', 'subscription_plans', 'user_subscriptions'
    ];
    
    const existingTableNames = tablesResult.rows.map(r => r.table_name);
    const missingTables = expectedTables.filter(table => !existingTableNames.includes(table));
    
    if (missingTables.length > 0) {
      console.log('\n❌ Missing critical tables:');
      missingTables.forEach(table => {
        console.log(`  - ${table}`);
      });
    } else {
      console.log('\n✅ All expected campaign tables are present!');
    }
    
  } catch (error) {
    console.error('Error analyzing database:', error.message);
  } finally {
    await pool.end();
  }
}

analyzeDatabase();
