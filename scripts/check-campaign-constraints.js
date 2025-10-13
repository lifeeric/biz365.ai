const { Pool } = require('pg');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '../docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

async function checkCampaignConstraints() {
  try {
    console.log('🔍 Checking campaign table constraints...\n');
    
    // Check constraints on campaigns table
    const constraintsResult = await pool.query(`
      SELECT 
        tc.constraint_name,
        tc.constraint_type,
        cc.check_clause
      FROM information_schema.table_constraints tc
      JOIN information_schema.check_constraints cc 
        ON tc.constraint_name = cc.constraint_name
      WHERE tc.table_schema = 'app' 
        AND tc.table_name = 'campaigns'
        AND tc.constraint_type = 'CHECK'
      ORDER BY tc.constraint_name;
    `);
    
    console.log('📋 Campaign Table Constraints:');
    constraintsResult.rows.forEach((constraint, index) => {
      console.log(`\n${index + 1}. ${constraint.constraint_name}:`);
      console.log(`   Type: ${constraint.constraint_type}`);
      console.log(`   Check: ${constraint.check_clause}`);
    });
    
    // Check existing campaigns to see what status values are used
    const campaignsResult = await pool.query(`
      SELECT DISTINCT status, COUNT(*) as count
      FROM app.campaigns 
      GROUP BY status
      ORDER BY status;
    `);
    
    console.log('\n📊 Current Campaign Status Values:');
    campaignsResult.rows.forEach((row, index) => {
      console.log(`   ${index + 1}. "${row.status}" (${row.count} campaigns)`);
    });
    
  } catch (error) {
    console.error('❌ Error checking constraints:', error);
  } finally {
    await pool.end();
  }
}

checkCampaignConstraints()
  .then(() => {
    console.log('\n✅ Constraint check completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Constraint check failed:', error);
    process.exit(1);
  });
