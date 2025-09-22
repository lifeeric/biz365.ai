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

async function safeMigration() {
  const client = await pool.connect();
  
  try {
    console.log('Checking existing tables...');
    
    // Check if businesses table already exists
    const tableCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name = 'businesses'
    `);
    
    if (tableCheck.rows.length > 0) {
      console.log('⚠️  Businesses table already exists. Checking structure...');
      
      // Check if the table has the required columns
      const columnCheck = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'businesses'
        AND column_name IN ('business_id', 'id', 'organization_id')
      `);
      
      console.log('Existing columns:', columnCheck.rows.map(row => row.column_name));
      
      if (columnCheck.rows.some(row => row.column_name === 'id')) {
        console.log('✅ Businesses table exists with correct structure');
        return;
      } else {
        console.log('❌ Businesses table exists but has wrong structure');
        console.log('Please manually drop the existing table or fix the structure');
        return;
      }
    }
    
    console.log('Creating businesses table...');
    
    // Create businesses table
    await client.query(`
      CREATE TABLE IF NOT EXISTS app.businesses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        country VARCHAR(100),
        postal_code VARCHAR(20),
        phone VARCHAR(50),
        email VARCHAR(255),
        website VARCHAR(500),
        google_place_id VARCHAR(255),
        google_business_profile_id VARCHAR(255),
        yelp_business_id VARCHAR(255),
        facebook_page_id VARCHAR(255),
        industry VARCHAR(100),
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    
    console.log('✅ Businesses table created');
    
    // Create reviews table
    await client.query(`
      CREATE TABLE IF NOT EXISTS app.reviews (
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
    
    console.log('✅ Reviews table created');
    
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
    
    // Create indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_businesses_organization_id ON app.businesses(organization_id)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_businesses_status ON app.businesses(status)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_business_id ON app.reviews(business_id)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform)
    `);
    
    console.log('✅ Indexes created');
    
    // Enable RLS
    await client.query(`ALTER TABLE app.businesses ENABLE ROW LEVEL SECURITY`);
    await client.query(`ALTER TABLE app.reviews ENABLE ROW LEVEL SECURITY`);
    await client.query(`ALTER TABLE app.business_platform_connections ENABLE ROW LEVEL SECURITY`);
    
    console.log('✅ Row Level Security enabled');
    
    // Create RLS policies
    await client.query(`
      DROP POLICY IF EXISTS businesses_org_policy ON app.businesses
    `);
    await client.query(`
      CREATE POLICY businesses_org_policy
        ON app.businesses
        USING (organization_id = app.get_organization_id_from_jwt())
    `);
    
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
    
    console.log('✅ RLS policies created');
    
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
    
    console.log('🎉 Migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

safeMigration().catch(console.error);
