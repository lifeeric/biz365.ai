const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function testBusinessesAPI() {
  try {
    console.log('🧪 Testing businesses API logic...');
    
    // First, let's check if there are any organizations
    const orgs = await pool.query('SELECT id, name FROM app.organizations LIMIT 5');
    console.log('📊 Organizations found:', orgs.rows.length);
    orgs.rows.forEach(org => {
      console.log(`  - ${org.name} (ID: ${org.id})`);
    });
    
    if (orgs.rows.length === 0) {
      console.log('⚠️ No organizations found. Creating a test organization...');
      
      // Create a test organization
      const testOrg = await pool.query(`
        INSERT INTO app.organizations (name, description, created_at, updated_at)
        VALUES ($1, $2, NOW(), NOW())
        RETURNING id, name
      `, ['Test Organization', 'Test organization for debugging']);
      
      console.log('✅ Created test organization:', testOrg.rows[0]);
    }
    
    // Get the first organization ID
    const orgResult = await pool.query('SELECT id FROM app.organizations LIMIT 1');
    const organizationId = orgResult.rows[0]?.id;
    
    if (!organizationId) {
      console.log('❌ No organization ID found');
      return;
    }
    
    console.log('🏢 Using organization ID:', organizationId);
    
    // Test the exact query from the businesses API
    console.log('🔍 Testing businesses query...');
    const businesses = await pool.query(`
      SELECT 
        b.*,
        COALESCE(
          json_build_object(
            'total_reviews', COALESCE(rs.total_reviews, 0),
            'average_rating', COALESCE(rs.average_rating, 0),
            'positive_reviews', COALESCE(rs.positive_reviews, 0),
            'recent_reviews', COALESCE(rs.recent_reviews, 0)
          ), 
          '{}'::json
        ) as reputation_summary
      FROM app.businesses b
      LEFT JOIN (
        SELECT 
          establishment_id,
          COUNT(*) as total_reviews,
          ROUND(AVG(rating), 1) as average_rating,
          COUNT(*) FILTER (WHERE sentiment = 'positive') as positive_reviews,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as recent_reviews
        FROM app.reviews 
        GROUP BY establishment_id
      ) rs ON b.id = rs.establishment_id
      WHERE b.organization_id = $1
      ORDER BY b.created_at DESC
    `, [organizationId]);
    
    console.log('✅ Businesses query successful:', businesses.rows.length, 'businesses found');
    
    // Test creating a business
    console.log('🏗️ Testing business creation...');
    const newBusiness = await pool.query(`
      INSERT INTO app.businesses (
        organization_id, name, description, address, city, state, 
        postal_code, phone, email, industry, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
      RETURNING id, name, organization_id
    `, [
      organizationId,
      'Test Business',
      'Test business for debugging',
      '123 Test Street',
      'Test City',
      'Test State',
      '12345',
      '123-456-7890',
      'test@example.com',
      'Technology',
      'active'
    ]);
    
    console.log('✅ Business created successfully:', newBusiness.rows[0]);
    
    // Test the query again with the new business
    const businessesWithData = await pool.query(`
      SELECT 
        b.*,
        COALESCE(
          json_build_object(
            'total_reviews', COALESCE(rs.total_reviews, 0),
            'average_rating', COALESCE(rs.average_rating, 0),
            'positive_reviews', COALESCE(rs.positive_reviews, 0),
            'recent_reviews', COALESCE(rs.recent_reviews, 0)
          ), 
          '{}'::json
        ) as reputation_summary
      FROM app.businesses b
      LEFT JOIN (
        SELECT 
          establishment_id,
          COUNT(*) as total_reviews,
          ROUND(AVG(rating), 1) as average_rating,
          COUNT(*) FILTER (WHERE sentiment = 'positive') as positive_reviews,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as recent_reviews
        FROM app.reviews 
        GROUP BY establishment_id
      ) rs ON b.id = rs.establishment_id
      WHERE b.organization_id = $1
      ORDER BY b.created_at DESC
    `, [organizationId]);
    
    console.log('✅ Final query with data:', businessesWithData.rows.length, 'businesses');
    businessesWithData.rows.forEach(business => {
      console.log(`  - ${business.name} (ID: ${business.id})`);
      console.log(`    Reputation: ${JSON.stringify(business.reputation_summary)}`);
    });
    
  } catch (error) {
    console.error('❌ Error testing businesses API:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    await pool.end();
  }
}

testBusinessesAPI();
