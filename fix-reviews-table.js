const { Pool } = require('pg');
require('dotenv').config({ path: './production.env' });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('DATABASE_URL not found in environment variables');
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: false
});

async function fixReviewsTable() {
  const client = await pool.connect();
  
  try {
    console.log('Fixing reviews table structure...');
    
    // First, let's check if we need to migrate data
    const existingData = await client.query(`
      SELECT COUNT(*) as count FROM app.reviews
    `);
    
    console.log(`Found ${existingData.rows[0].count} existing reviews`);
    
    if (parseInt(existingData.rows[0].count) > 0) {
      console.log('⚠️  There are existing reviews. Creating backup...');
      
      // Create backup table
      await client.query(`
        CREATE TABLE IF NOT EXISTS app.reviews_backup AS 
        SELECT * FROM app.reviews
      `);
      
      console.log('✅ Backup created as app.reviews_backup');
    }
    
    // Drop the existing reviews table
    await client.query(`DROP TABLE IF EXISTS app.reviews CASCADE`);
    console.log('✅ Old reviews table dropped');
    
    // Create the new reviews table with correct structure
    await client.query(`
      CREATE TABLE app.reviews (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES app.businesses(id) ON DELETE CASCADE,
        platform VARCHAR(50) NOT NULL CHECK (platform IN ('google', 'yelp', 'facebook', 'tripadvisor', 'other')),
        platform_review_id VARCHAR(255),
        reviewer_name VARCHAR(255),
        reviewer_photo_url TEXT,
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        review_text TEXT,
        review_date TIMESTAMP WITH TIME ZONE,
        response_text TEXT,
        response_date TIMESTAMP WITH TIME ZONE,
        sentiment VARCHAR(20) CHECK (sentiment IN ('positive', 'neutral', 'negative')),
        is_verified BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    
    console.log('✅ New reviews table created');
    
    // Create indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_business_id ON app.reviews(business_id)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_rating ON app.reviews(rating)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON app.reviews(sentiment)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_review_date ON app.reviews(review_date)
    `);
    
    console.log('✅ Indexes created');
    
    // Enable RLS
    await client.query(`ALTER TABLE app.reviews ENABLE ROW LEVEL SECURITY`);
    
    // Create RLS policy
    await client.query(`
      DROP POLICY IF EXISTS reviews_org_policy ON app.reviews
    `);
    await client.query(`
      CREATE POLICY reviews_org_policy
        ON app.reviews
        USING (business_id IN (
          SELECT id FROM app.businesses 
          WHERE organization_id = app.get_organization_id_from_jwt()
        ))
    `);
    
    console.log('✅ RLS policy created');
    
    // Create business_platform_connections table
    await client.query(`
      CREATE TABLE IF NOT EXISTS app.business_platform_connections (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES app.businesses(id) ON DELETE CASCADE,
        platform VARCHAR(50) NOT NULL CHECK (platform IN ('google', 'yelp', 'facebook', 'tripadvisor')),
        platform_business_id VARCHAR(255) NOT NULL,
        access_token TEXT,
        refresh_token TEXT,
        token_expires_at TIMESTAMP WITH TIME ZONE,
        is_active BOOLEAN DEFAULT TRUE,
        last_sync_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(business_id, platform)
      )
    `);
    
    console.log('✅ Business platform connections table created');
    
    // Create indexes for business_platform_connections
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_business_platform_connections_business_id ON app.business_platform_connections(business_id)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_business_platform_connections_platform ON app.business_platform_connections(platform)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_business_platform_connections_is_active ON app.business_platform_connections(is_active)
    `);
    
    // Enable RLS for business_platform_connections
    await client.query(`ALTER TABLE app.business_platform_connections ENABLE ROW LEVEL SECURITY`);
    
    // Create RLS policy for business_platform_connections
    await client.query(`
      DROP POLICY IF EXISTS business_platform_connections_org_policy ON app.business_platform_connections
    `);
    await client.query(`
      CREATE POLICY business_platform_connections_org_policy
        ON app.business_platform_connections
        USING (business_id IN (
          SELECT id FROM app.businesses 
          WHERE organization_id = app.get_organization_id_from_jwt()
        ))
    `);
    
    console.log('✅ Business platform connections RLS policy created');
    
    // Create the reputation summary function
    await client.query(`
      CREATE OR REPLACE FUNCTION app.get_business_reputation_summary(business_uuid UUID)
      RETURNS TABLE (
        total_reviews BIGINT,
        average_rating NUMERIC,
        positive_reviews BIGINT,
        neutral_reviews BIGINT,
        negative_reviews BIGINT,
        recent_reviews BIGINT,
        platform_breakdown JSONB
      ) AS $$
      BEGIN
        RETURN QUERY
        SELECT 
          COUNT(*) as total_reviews,
          ROUND(AVG(r.rating), 1) as average_rating,
          COUNT(*) FILTER (WHERE r.sentiment = 'positive') as positive_reviews,
          COUNT(*) FILTER (WHERE r.sentiment = 'neutral') as neutral_reviews,
          COUNT(*) FILTER (WHERE r.sentiment = 'negative') as negative_reviews,
          COUNT(*) FILTER (WHERE r.review_date >= NOW() - INTERVAL '30 days') as recent_reviews,
          jsonb_object_agg(
            r.platform, 
            jsonb_build_object(
              'count', platform_counts.count,
              'average_rating', platform_counts.avg_rating
            )
          ) as platform_breakdown
        FROM app.reviews r
        LEFT JOIN (
          SELECT 
            platform,
            COUNT(*) as count,
            ROUND(AVG(rating), 1) as avg_rating
          FROM app.reviews 
          WHERE business_id = business_uuid
          GROUP BY platform
        ) platform_counts ON r.platform = platform_counts.platform
        WHERE r.business_id = business_uuid
        GROUP BY r.business_id;
      END;
      $$ LANGUAGE plpgsql
    `);
    
    console.log('✅ Reputation summary function created');
    
    console.log('🎉 Reviews table structure fixed successfully!');
    
    if (parseInt(existingData.rows[0].count) > 0) {
      console.log('📝 Note: Original data backed up to app.reviews_backup table');
      console.log('You may need to migrate data from the backup if needed');
    }
    
  } catch (error) {
    console.error('❌ Error fixing reviews table:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

fixReviewsTable().catch(console.error);
