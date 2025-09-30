const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkDatabaseDetails() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    // Check current database name
    const dbResult = await client.query('SELECT current_database(), current_schema();');
    console.log('📊 DATABASE INFO:');
    console.log(`Current database: ${dbResult.rows[0].current_database}`);
    console.log(`Current schema: ${dbResult.rows[0].current_schema}\n`);

    // Check all schemas
    const schemasResult = await client.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
      ORDER BY schema_name;
    `);

    console.log('📋 AVAILABLE SCHEMAS:');
    schemasResult.rows.forEach((row, index) => {
      console.log(`${index + 1}. ${row.schema_name}`);
    });

    // Check tables in all schemas
    const allTablesResult = await client.query(`
      SELECT 
        table_schema,
        table_name,
        table_type
      FROM information_schema.tables 
      WHERE table_schema NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
      ORDER BY table_schema, table_name;
    `);

    console.log('\n📋 ALL TABLES IN ALL SCHEMAS:');
    console.log('=============================');
    
    if (allTablesResult.rows.length === 0) {
      console.log('❌ No tables found in any schema!');
      console.log('   The database is completely empty.');
    } else {
      let currentSchema = '';
      allTablesResult.rows.forEach((row) => {
        if (row.table_schema !== currentSchema) {
          currentSchema = row.table_schema;
          console.log(`\n📁 Schema: ${currentSchema}`);
        }
        console.log(`   - ${row.table_name} (${row.table_type})`);
      });
      console.log(`\n📊 Total tables: ${allTablesResult.rows.length}`);
    }

    // Check if there are other databases on this server
    console.log('\n🔍 CHECKING FOR OTHER DATABASES:');
    console.log('=================================');
    
    const databasesResult = await client.query(`
      SELECT datname 
      FROM pg_database 
      WHERE datistemplate = false
      ORDER BY datname;
    `);

    console.log('Available databases:');
    databasesResult.rows.forEach((row, index) => {
      const isCurrent = row.datname === dbResult.rows[0].current_database;
      console.log(`${index + 1}. ${row.datname}${isCurrent ? ' (CURRENT)' : ''}`);
    });

  } catch (error) {
    console.error('❌ Database check failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the check
checkDatabaseDetails();
