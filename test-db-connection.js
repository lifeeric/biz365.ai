const { Pool } = require('pg');

// Database connection configuration
const dbConfig = {
  user: 'biz365_user',
  host: '89.117.75.191',
  database: 'postgres',
  password: 'asdfghjkl',
  port: 5432,
  ssl: false, // Set to true if SSL is required
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
};

async function testDatabaseConnection() {
  console.log('🔍 Testing database connection...');
  console.log('📊 Connection details:', {
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    ssl: dbConfig.ssl
  });

  const pool = new Pool(dbConfig);

  try {
    // Test basic connection
    console.log('\n1️⃣ Testing basic connection...');
    const client = await pool.connect();
    console.log('✅ Database connection successful!');

    // Test database version
    console.log('\n2️⃣ Getting database version...');
    const versionResult = await client.query('SELECT version()');
    console.log('📋 Database version:', versionResult.rows[0].version);

    // Test if we can access the app schema
    console.log('\n3️⃣ Checking app schema...');
    const schemaResult = await client.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name = 'app'
    `);
    
    if (schemaResult.rows.length > 0) {
      console.log('✅ App schema exists');
      
      // List tables in app schema
      console.log('\n4️⃣ Listing tables in app schema...');
      const tablesResult = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'app'
        ORDER BY table_name
      `);
      
      console.log('📋 Tables in app schema:');
      tablesResult.rows.forEach(row => {
        console.log(`   - ${row.table_name}`);
      });

      // Check specific tables we need
      console.log('\n5️⃣ Checking critical tables...');
      const criticalTables = ['users', 'organizations', 'qr_codes', 'qr_scans', 'qr_redemptions'];
      
      for (const tableName of criticalTables) {
        try {
          const tableCheck = await client.query(`
            SELECT COUNT(*) as count 
            FROM app.${tableName} 
            LIMIT 1
          `);
          console.log(`✅ Table '${tableName}' exists and accessible (${tableCheck.rows[0].count} rows)`);
        } catch (error) {
          console.log(`❌ Table '${tableName}' - Error: ${error.message}`);
        }
      }

    } else {
      console.log('❌ App schema does not exist');
      console.log('🔧 Available schemas:');
      const allSchemas = await client.query(`
        SELECT schema_name 
        FROM information_schema.schemata 
        WHERE schema_name NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
        ORDER BY schema_name
      `);
      allSchemas.rows.forEach(row => {
        console.log(`   - ${row.schema_name}`);
      });
    }

    client.release();
    console.log('\n✅ Database test completed successfully!');

  } catch (error) {
    console.error('\n❌ Database connection failed!');
    console.error('🚨 Error details:', {
      code: error.code,
      message: error.message,
      detail: error.detail,
      hint: error.hint
    });
    
    // Common error solutions
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Possible solutions:');
      console.log('   - Check if PostgreSQL server is running');
      console.log('   - Verify host and port are correct');
      console.log('   - Check firewall settings');
    } else if (error.code === '28P01') {
      console.log('\n💡 Authentication failed:');
      console.log('   - Check username and password');
      console.log('   - Verify user has access to the database');
    } else if (error.code === '3D000') {
      console.log('\n💡 Database does not exist:');
      console.log('   - Check database name');
      console.log('   - Create the database if needed');
    }
    
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the test
testDatabaseConnection().catch(console.error);
