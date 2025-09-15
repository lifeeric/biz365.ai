const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function checkPermissions() {
  try {
    console.log('🔍 CHECKING DATABASE PERMISSIONS\n');
    console.log('=' .repeat(50));
    
    // Check current user and roles
    console.log('👤 Current User Info:');
    const userInfo = await pool.query(`
      SELECT 
        current_user as current_user,
        session_user as session_user,
        current_database() as database_name,
        inet_server_addr() as server_ip,
        inet_server_port() as server_port
    `);
    
    const info = userInfo.rows[0];
    console.log(`   User: ${info.current_user}`);
    console.log(`   Session User: ${info.session_user}`);
    console.log(`   Database: ${info.database_name}`);
    console.log(`   Server: ${info.server_ip}:${info.server_port}`);
    
    // Check user roles and permissions
    console.log('\n🔐 User Roles and Permissions:');
    const roles = await pool.query(`
      SELECT 
        rolname,
        rolsuper,
        rolinherit,
        rolcreaterole,
        rolcreatedb,
        rolcanlogin,
        rolreplication
      FROM pg_roles 
      WHERE rolname = current_user
    `);
    
    if (roles.rows.length > 0) {
      const role = roles.rows[0];
      console.log(`   Role: ${role.rolname}`);
      console.log(`   Superuser: ${role.rolsuper ? 'Yes' : 'No'}`);
      console.log(`   Can Create Roles: ${role.rolcreaterole ? 'Yes' : 'No'}`);
      console.log(`   Can Create Databases: ${role.rolcreatedb ? 'Yes' : 'No'}`);
      console.log(`   Can Login: ${role.rolcanlogin ? 'Yes' : 'No'}`);
    }
    
    // Check database permissions
    console.log('\n🗄️ Database Permissions:');
    const dbPerms = await pool.query(`
      SELECT 
        datname,
        datacl
      FROM pg_database 
      WHERE datname = current_database()
    `);
    
    if (dbPerms.rows.length > 0) {
      console.log(`   Database: ${dbPerms.rows[0].datname}`);
      console.log(`   ACL: ${dbPerms.rows[0].datacl || 'No specific permissions set'}`);
    }
    
    // Check schema permissions
    console.log('\n📋 Schema Permissions:');
    const schemaPerms = await pool.query(`
      SELECT 
        schema_name,
        schema_owner
      FROM information_schema.schemata 
      WHERE schema_name NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
    `);
    
    if (schemaPerms.rows.length > 0) {
      console.log('   Available schemas:');
      schemaPerms.rows.forEach(schema => {
        console.log(`   - ${schema.schema_name} (owner: ${schema.schema_owner})`);
      });
    } else {
      console.log('   No custom schemas found');
    }
    
    // Check if we can create schemas
    console.log('\n🧪 Testing Schema Creation:');
    try {
      await pool.query('CREATE SCHEMA test_schema_creation');
      console.log('✅ Can create schemas');
      await pool.query('DROP SCHEMA test_schema_creation');
      console.log('✅ Can drop schemas');
    } catch (error) {
      console.log(`❌ Cannot create schemas: ${error.message}`);
    }
    
    // Check if we can create tables in public schema
    console.log('\n🧪 Testing Table Creation in Public Schema:');
    try {
      await pool.query('CREATE TABLE test_table_creation (id SERIAL PRIMARY KEY)');
      console.log('✅ Can create tables in public schema');
      await pool.query('DROP TABLE test_table_creation');
      console.log('✅ Can drop tables in public schema');
    } catch (error) {
      console.log(`❌ Cannot create tables: ${error.message}`);
    }
    
    console.log('\n💡 Recommendations:');
    if (!roles.rows[0]?.rolsuper) {
      console.log('   - User is not a superuser');
      console.log('   - Need superuser privileges to create schemas');
      console.log('   - Consider connecting as postgres user to initialize database');
    }
    
    console.log('\n' + '=' .repeat(50));
    
  } catch (error) {
    console.error('❌ Permission check failed:', error.message);
    console.error('   Error Code:', error.code);
  } finally {
    await pool.end();
  }
}

checkPermissions();
