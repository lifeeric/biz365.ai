const { db } = require('./dist/db/db.js');

async function debugConnection() {
  try {
    console.log('🔍 DEBUGGING DATABASE CONNECTION...\n');
    
    // Get connection config
    const config = db.getConfig();
    console.log('📋 DATABASE CONFIG:');
    console.log(`  - Host: ${config.host}`);
    console.log(`  - Port: ${config.port}`);
    console.log(`  - Database: ${config.database}`);
    console.log(`  - User: ${config.user}`);
    console.log(`  - SSL: ${config.ssl}`);
    
    // Test basic connection
    console.log('\n🔌 TESTING CONNECTION...');
    const testResult = await db.query('SELECT 1 as test');
    console.log('✅ Basic connection works:', testResult.rows[0]);
    
    // Check if we can see the users table
    console.log('\n📊 CHECKING USERS TABLE...');
    const tableCheck = await db.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'users'
    `);
    console.log('Users table exists:', tableCheck.rows.length > 0);
    
    // Check users table columns
    console.log('\n📋 CHECKING USERS TABLE COLUMNS...');
    const columnsResult = await db.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('Columns in users table:');
    columnsResult.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type}`);
    });
    
    // Check specifically for organization_id
    const orgIdCheck = await db.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND column_name = 'organization_id'
    `);
    
    console.log('\n🎯 ORGANIZATION_ID CHECK:');
    console.log('organization_id column exists:', orgIdCheck.rows.length > 0);
    
    if (orgIdCheck.rows.length > 0) {
      // Check data in organization_id column
      const dataCheck = await db.query(`
        SELECT COUNT(*) as total, 
               COUNT(organization_id) as with_org_id
        FROM app.users
      `);
      console.log('Data status:', dataCheck.rows[0]);
    }
    
    // Test a simple query on users table
    console.log('\n👥 TESTING USERS QUERY...');
    try {
      const usersResult = await db.query('SELECT id, email FROM app.users LIMIT 3');
      console.log('✅ Users query works, found', usersResult.rows.length, 'users');
      usersResult.rows.forEach(user => {
        console.log(`  - ${user.email}: ${user.id}`);
      });
    } catch (error) {
      console.log('❌ Users query failed:', error.message);
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

debugConnection();
