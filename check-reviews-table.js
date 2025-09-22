const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkReviewsTable() {
  try {
    console.log('🔍 Checking reviews table structure...');
    
    // Check if table exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'reviews'
      );
    `);
    
    console.log('✅ Reviews table exists:', tableExists.rows[0].exists);
    
    if (tableExists.rows[0].exists) {
      // Get table structure
      const structure = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'reviews'
        ORDER BY ordinal_position;
      `);
      
      console.log('📋 Reviews table structure:');
      structure.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
      });
      
      // Check if we can query the table
      const count = await pool.query('SELECT COUNT(*) FROM app.reviews');
      console.log('📊 Total reviews:', count.rows[0].count);
      
      // Test the specific query from businesses API
      console.log('🧪 Testing businesses API query...');
      const testQuery = await pool.query(`
        SELECT 
          establishment_id,
          COUNT(*) as total_reviews,
          ROUND(AVG(rating), 1) as average_rating,
          COUNT(*) FILTER (WHERE sentiment = 'positive') as positive_reviews,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as recent_reviews
        FROM app.reviews 
        GROUP BY establishment_id
        LIMIT 5
      `);
      
      console.log('✅ Reviews aggregation query works:', testQuery.rows.length, 'results');
      testQuery.rows.forEach(row => {
        console.log(`  - Establishment ${row.establishment_id}: ${row.total_reviews} reviews, ${row.average_rating} avg rating`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error checking reviews table:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    await pool.end();
  }
}

checkReviewsTable();
