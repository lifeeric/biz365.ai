const { Client } = require('pg');

// Database connection
const client = new Client({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkDatabase() {
  try {
    await client.connect();
    console.log('🔗 Connected to database successfully!\n');

    // Get all tables
    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);

    console.log('📋 CURRENT DATABASE TABLES:');
    console.log('==========================');
    
    if (result.rows.length === 0) {
      console.log('❌ No tables found in the database!');
      console.log('   The database appears to be empty.');
    } else {
      result.rows.forEach((row, index) => {
        console.log(`${index + 1}. ${row.table_name}`);
      });
      console.log(`\n📊 Total tables: ${result.rows.length}`);
    }

    // Check specific tables we need
    const requiredTables = ['organizations', 'customers', 'feedback', 'feedback_templates', 'reviews'];
    
    console.log('\n🎯 REQUIRED TABLES STATUS:');
    console.log('==========================');
    
    for (const tableName of requiredTables) {
      const tableExists = result.rows.some(row => row.table_name === tableName);
      if (tableExists) {
        console.log(`✅ ${tableName} - EXISTS`);
      } else {
        console.log(`❌ ${tableName} - MISSING`);
      }
    }

    // Summary
    const existingCount = requiredTables.filter(tableName => 
      result.rows.some(row => row.table_name === tableName)
    ).length;
    
    console.log(`\n📊 SUMMARY:`);
    console.log(`Total tables in database: ${result.rows.length}`);
    console.log(`Required tables found: ${existingCount}/${requiredTables.length}`);
    
    if (existingCount === requiredTables.length) {
      console.log('\n🎉 All required tables exist!');
    } else {
      console.log('\n⚠️  Missing tables need to be created.');
      console.log('Run the migration: 20240130000003-create-feedback-system-error-free.sql');
    }

  } catch (error) {
    console.error('❌ Database check failed:', error.message);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed.');
  }
}

// Run the check
checkDatabase();
