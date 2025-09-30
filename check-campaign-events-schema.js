const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkCampaignEventsSchema() {
  const client = await pool.connect();
  
  try {
    console.log('🔍 Checking Campaign Events Schema...');
    
    // Check current table structure
    const result = await client.query(`
      SELECT 
          column_name, 
          data_type, 
          is_nullable,
          column_default
      FROM information_schema.columns 
      WHERE table_name = 'campaign_events' 
      ORDER BY ordinal_position;
    `);
    
    console.log('📊 Current Campaign Events Table Structure:');
    console.table(result.rows);
    
    // Check if title and banner_image columns exist
    const titleExists = result.rows.find(row => row.column_name === 'title');
    const bannerImageExists = result.rows.find(row => row.column_name === 'banner_image');
    
    console.log('\n🎯 Required Fields Status:');
    console.log(`Title field: ${titleExists ? '✅ EXISTS' : '❌ MISSING'}`);
    console.log(`Banner Image field: ${bannerImageExists ? '✅ EXISTS' : '❌ MISSING'}`);
    
    if (!titleExists || !bannerImageExists) {
      console.log('\n⚠️  Some required fields are missing. We can work around this by:');
      console.log('1. Using the existing "name" field as title');
      console.log('2. Storing banner image data in the "metadata" JSONB field');
      console.log('3. This approach maintains compatibility without requiring schema changes');
    } else {
      console.log('\n✅ All required fields are present!');
    }
    
  } catch (error) {
    console.error('❌ Schema check failed:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// Run the check
checkCampaignEventsSchema()
  .then(() => {
    console.log('🎉 Schema check completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Schema check failed:', error);
    process.exit(1);
  });
