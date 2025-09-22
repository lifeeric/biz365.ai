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

async function addMissingColumns() {
  const client = await pool.connect();
  
  try {
    console.log('Adding missing columns to existing tables...');
    
    // Add missing columns to reviews table
    const reviewsColumns = [
      'business_id UUID REFERENCES app.businesses(id) ON DELETE CASCADE',
      'reviewer_photo_url TEXT',
      'review_text TEXT',
      'review_date TIMESTAMP WITH TIME ZONE',
      'response_text TEXT',
      'response_date TIMESTAMP WITH TIME ZONE'
    ];
    
    for (const column of reviewsColumns) {
      try {
        const [columnName] = column.split(' ')[0].split('(');
        await client.query(`ALTER TABLE app.reviews ADD COLUMN IF NOT EXISTS ${columnName} ${column.split(' ').slice(1).join(' ')}`);
        console.log(`✅ Added column: ${columnName}`);
      } catch (error) {
        if (error.code === '42701') {
          console.log(`ℹ️  Column already exists: ${column.split(' ')[0]}`);
        } else {
          console.log(`⚠️  Could not add column ${column.split(' ')[0]}: ${error.message}`);
        }
      }
    }
    
    // Update the platform constraint if needed
    try {
      await client.query(`
        ALTER TABLE app.reviews 
        DROP CONSTRAINT IF EXISTS reviews_platform_check
      `);
      await client.query(`
        ALTER TABLE app.reviews 
        ADD CONSTRAINT reviews_platform_check 
        CHECK (platform IN ('google', 'yelp', 'facebook', 'tripadvisor', 'other'))
      `);
      console.log('✅ Updated platform constraint');
    } catch (error) {
      console.log(`⚠️  Could not update platform constraint: ${error.message}`);
    }
    
    // Update the rating constraint if needed
    try {
      await client.query(`
        ALTER TABLE app.reviews 
        DROP CONSTRAINT IF EXISTS reviews_rating_check
      `);
      await client.query(`
        ALTER TABLE app.reviews 
        ADD CONSTRAINT reviews_rating_check 
        CHECK (rating >= 1 AND rating <= 5)
      `);
      console.log('✅ Updated rating constraint');
    } catch (error) {
      console.log(`⚠️  Could not update rating constraint: ${error.message}`);
    }
    
    // Update the sentiment constraint if needed
    try {
      await client.query(`
        ALTER TABLE app.reviews 
        DROP CONSTRAINT IF EXISTS reviews_sentiment_check
      `);
      await client.query(`
        ALTER TABLE app.reviews 
        ADD CONSTRAINT reviews_sentiment_check 
        CHECK (sentiment IN ('positive', 'neutral', 'negative'))
      `);
      console.log('✅ Updated sentiment constraint');
    } catch (error) {
      console.log(`⚠️  Could not update sentiment constraint: ${error.message}`);
    }
    
    // Create business_platform_connections table if it doesn't exist
    try {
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
    } catch (error) {
      console.log(`⚠️  Could not create business_platform_connections table: ${error.message}`);
    }
    
    // Create indexes
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_reviews_business_id ON app.reviews(business_id)',
      'CREATE INDEX IF NOT EXISTS idx_reviews_platform ON app.reviews(platform)',
      'CREATE INDEX IF NOT EXISTS idx_reviews_rating ON app.reviews(rating)',
      'CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON app.reviews(sentiment)',
      'CREATE INDEX IF NOT EXISTS idx_reviews_review_date ON app.reviews(review_date)',
      'CREATE INDEX IF NOT EXISTS idx_business_platform_connections_business_id ON app.business_platform_connections(business_id)',
      'CREATE INDEX IF NOT EXISTS idx_business_platform_connections_platform ON app.business_platform_connections(platform)',
      'CREATE INDEX IF NOT EXISTS idx_business_platform_connections_is_active ON app.business_platform_connections(is_active)'
    ];
    
    for (const indexQuery of indexes) {
      try {
        await client.query(indexQuery);
        console.log(`✅ Created index: ${indexQuery.split('idx_')[1]?.split(' ')[0] || 'unknown'}`);
      } catch (error) {
        console.log(`⚠️  Could not create index: ${error.message}`);
      }
    }
    
    // Create the reputation summary function
    try {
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
    } catch (error) {
      console.log(`⚠️  Could not create reputation function: ${error.message}`);
    }
    
    console.log('🎉 Database structure updated successfully!');
    
  } catch (error) {
    console.error('❌ Error updating database:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

addMissingColumns().catch(console.error);
