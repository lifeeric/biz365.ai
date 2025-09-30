const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
});

async function checkAllTables() {
  try {
    console.log('🔍 Checking all tables in database...\n');
    
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    
    console.log('All tables in database:');
    result.rows.forEach(row => {
      console.log(`  - ${row.table_name}`);
    });
    
    console.log(`\nTotal tables: ${result.rows.length}`);
    
    // Check specifically for campaign tables
    const campaignTables = result.rows.filter(row => 
      row.table_name.includes('campaign') || 
      row.table_name.includes('credit') || 
      row.table_name.includes('subscription')
    );
    
    console.log('\n🎯 Campaign-related tables:');
    if (campaignTables.length > 0) {
      campaignTables.forEach(row => {
        console.log(`  ✅ ${row.table_name}`);
      });
    } else {
      console.log('  ❌ No campaign-related tables found');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkAllTables();