const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function initializeDatabase() {
  try {
    console.log('🚀 INITIALIZING BIZ365 DATABASE\n');
    console.log('=' .repeat(50));
    
    // Read the production tables SQL file
    const sqlFile = path.join(__dirname, 'create-production-tables.sql');
    const sqlContent = fs.readFileSync(sqlFile, 'utf8');
    
    console.log('📋 Running database initialization script...');
    
    // Split the SQL content by semicolons and execute each statement
    const statements = sqlContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
    
    let successCount = 0;
    let errorCount = 0;
    
    for (const statement of statements) {
      try {
        if (statement.trim()) {
          await pool.query(statement);
          successCount++;
        }
      } catch (error) {
        // Some errors are expected (like "already exists")
        if (error.message.includes('already exists') || 
            error.message.includes('does not exist') ||
            error.message.includes('duplicate key')) {
          console.log(`   ⚠️  ${error.message.split('\n')[0]}`);
        } else {
          console.error(`   ❌ Error: ${error.message}`);
          errorCount++;
        }
      }
    }
    
    console.log(`\n📊 Execution Summary:`);
    console.log(`   ✅ Successful statements: ${successCount}`);
    console.log(`   ⚠️  Warnings: ${errorCount}`);
    
    // Verify the setup
    console.log('\n🔍 Verifying database setup...');
    
    // Check if app schema exists
    const schemaCheck = await pool.query(`
      SELECT EXISTS(
        SELECT 1 FROM information_schema.schemata 
        WHERE schema_name = 'app'
      ) as exists
    `);
    
    if (schemaCheck.rows[0].exists) {
      console.log('✅ App schema created successfully');
      
      // Check tables
      const tablesCheck = await pool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'app' 
        ORDER BY table_name
      `);
      
      console.log(`✅ Created ${tablesCheck.rows.length} tables:`);
      tablesCheck.rows.forEach(table => {
        console.log(`   - ${table.table_name}`);
      });
      
      // Test basic functionality
      console.log('\n🧪 Testing basic functionality...');
      
      // Test OTP request creation
      const testOtp = await pool.query(`
        INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at)
        VALUES ('test@example.com', 'test', 'test_hash', NOW() + INTERVAL '10 minutes')
        RETURNING id
      `);
      console.log('✅ OTP request creation works');
      
      // Clean up test data
      await pool.query('DELETE FROM app.otp_requests WHERE email = $1', ['test@example.com']);
      console.log('✅ Test data cleaned up');
      
    } else {
      console.log('❌ App schema was not created');
    }
    
    console.log('\n🎉 DATABASE INITIALIZATION COMPLETED!');
    console.log('=' .repeat(50));
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    console.error('   Error Code:', error.code);
  } finally {
    await pool.end();
  }
}

initializeDatabase();
