const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function checkDatabaseSchema() {
  try {
    console.log('🔍 DATABASE SCHEMA CHECK\n');
    
    // Check what schemas exist
    console.log('📋 Available Schemas:');
    const schemas = await pool.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
      ORDER BY schema_name
    `);
    
    schemas.rows.forEach(schema => {
      console.log(`   - ${schema.schema_name}`);
    });
    
    // Check what tables exist in public schema
    console.log('\n🗂️  Tables in public schema:');
    const publicTables = await pool.query(`
      SELECT table_name, table_type
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    if (publicTables.rows.length > 0) {
      publicTables.rows.forEach(table => {
        console.log(`   - ${table.table_name} (${table.table_type})`);
      });
    } else {
      console.log('   No tables found in public schema');
    }
    
    // Check if app schema exists
    console.log('\n🔍 Checking for app schema...');
    const appSchemaExists = await pool.query(`
      SELECT EXISTS(
        SELECT 1 FROM information_schema.schemata 
        WHERE schema_name = 'app'
      ) as exists
    `);
    
    if (appSchemaExists.rows[0].exists) {
      console.log('✅ App schema exists');
      
      // Check tables in app schema
      const appTables = await pool.query(`
        SELECT table_name, table_type
        FROM information_schema.tables 
        WHERE table_schema = 'app' 
        ORDER BY table_name
      `);
      
      console.log(`   Found ${appTables.rows.length} tables in app schema:`);
      appTables.rows.forEach(table => {
        console.log(`   - ${table.table_name} (${table.table_type})`);
      });
    } else {
      console.log('❌ App schema does not exist');
      console.log('   This means the database needs to be initialized');
    }
    
    // Check if we're connected to the right database
    console.log('\n🔗 Database Connection Info:');
    const dbInfo = await pool.query(`
      SELECT 
        current_database() as db_name,
        current_user as db_user,
        inet_server_addr() as server_ip,
        inet_server_port() as server_port
    `);
    
    const info = dbInfo.rows[0];
    console.log(`   Database: ${info.db_name}`);
    console.log(`   User: ${info.db_user}`);
    console.log(`   Server: ${info.server_ip}:${info.server_port}`);
    
    console.log('\n💡 Next Steps:');
    if (!appSchemaExists.rows[0].exists) {
      console.log('   1. Run database initialization scripts');
      console.log('   2. Create app schema and required tables');
      console.log('   3. Set up proper permissions and RLS policies');
    } else {
      console.log('   Database appears to be properly initialized');
    }
    
  } catch (error) {
    console.error('❌ Schema Check Failed:', error.message);
    console.error('   Error Code:', error.code);
  } finally {
    await pool.end();
  }
}

checkDatabaseSchema();
