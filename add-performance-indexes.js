const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function addPerformanceIndexes() {
  try {
    console.log('🚀 Adding Performance Indexes...\n');
    
    // High-priority indexes for critical queries
    const criticalIndexes = [
      // NFC redirects - most critical for performance
      {
        name: 'idx_nfc_tags_uid_active',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_uid_active ON app.nfc_tags(uid) WHERE is_active = true",
        description: 'Fast NFC tag lookup for active tags'
      },
      {
        name: 'idx_nfc_tags_organization_active',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_organization_active ON app.nfc_tags(organization_id, is_active) WHERE is_active = true",
        description: 'Multi-tenant NFC tag queries'
      },
      
      // User authentication - critical for login performance
      {
        name: 'idx_users_email_verified',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_verified ON app.users(email) WHERE email_verified_at IS NOT NULL",
        description: 'Fast verified user lookup'
      },
      {
        name: 'idx_users_organization_active',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_organization_active ON app.users(organization_id, deleted_at) WHERE deleted_at IS NULL",
        description: 'Multi-tenant user queries'
      },
      
      // OTP performance - critical for auth flow
      {
        name: 'idx_otp_requests_email_expires',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_requests_email_expires ON app.otp_requests(email, expires_at) WHERE expires_at > NOW()",
        description: 'Fast OTP validation queries'
      },
      {
        name: 'idx_otp_requests_purpose_email',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_requests_purpose_email ON app.otp_requests(purpose, email, created_at)",
        description: 'OTP rate limiting and validation'
      },
      
      // Analytics and tracking
      {
        name: 'idx_nfc_scans_org_timestamp',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_scans_org_timestamp ON app.nfc_scans(organization_id, scan_timestamp DESC)",
        description: 'Analytics queries by organization'
      },
      {
        name: 'idx_analytics_events_org_type_time',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_analytics_events_org_type_time ON app.analytics_events(organization_id, event_type, occurred_at DESC)",
        description: 'Analytics dashboard queries'
      },
      
      // OAuth accounts
      {
        name: 'idx_oauth_accounts_provider_user',
        query: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_oauth_accounts_provider_user ON app.oauth_accounts(provider, provider_user_id) WHERE last_used_at > NOW() - INTERVAL '30 days'",
        description: 'OAuth account lookup and cleanup'
      }
    ];
    
    console.log('📊 Creating critical performance indexes...\n');
    
    for (const index of criticalIndexes) {
      try {
        console.log(`Creating: ${index.name}`);
        console.log(`Purpose: ${index.description}`);
        
        const startTime = Date.now();
        await pool.query(index.query);
        const duration = Date.now() - startTime;
        
        console.log(`✅ Created in ${duration}ms\n`);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`⚠️ Index already exists: ${index.name}\n`);
        } else if (error.message.includes('must be owner')) {
          console.log(`❌ Permission denied for: ${index.name}`);
          console.log(`   This index requires superuser privileges\n`);
        } else {
          console.log(`❌ Error creating ${index.name}: ${error.message}\n`);
        }
      }
    }
    
    // Test query performance improvements
    console.log('🧪 Testing query performance...\n');
    
    const testQueries = [
      {
        name: 'NFC Tag Lookup (UID)',
        query: "SELECT * FROM app.nfc_tags WHERE uid = 'BZR7VDQF' AND is_active = true",
        expectedImprovement: 'Should be < 10ms'
      },
      {
        name: 'User Email Lookup',
        query: "SELECT * FROM app.users WHERE email = 'admin@biz365.ai' AND email_verified_at IS NOT NULL",
        expectedImprovement: 'Should be < 5ms'
      },
      {
        name: 'OTP Validation',
        query: "SELECT * FROM app.otp_requests WHERE email = 'test@example.com' AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1",
        expectedImprovement: 'Should be < 5ms'
      },
      {
        name: 'Organization NFC Tags',
        query: "SELECT COUNT(*) FROM app.nfc_tags WHERE organization_id = 'default' AND is_active = true",
        expectedImprovement: 'Should be < 10ms'
      }
    ];
    
    for (const test of testQueries) {
      try {
        const startTime = Date.now();
        await pool.query(test.query);
        const duration = Date.now() - startTime;
        
        console.log(`📈 ${test.name}: ${duration}ms (${test.expectedImprovement})`);
      } catch (error) {
        console.log(`❌ ${test.name}: Error - ${error.message}`);
      }
    }
    
    // Check current index usage
    console.log('\n📋 Checking index usage statistics...\n');
    
    const indexStats = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        indexname,
        idx_scan as scans,
        idx_tup_read as tuples_read,
        idx_tup_fetch as tuples_fetched
      FROM pg_stat_user_indexes 
      WHERE schemaname = 'app' 
      AND indexname LIKE 'idx_%'
      ORDER BY idx_scan DESC
      LIMIT 10
    `);
    
    if (indexStats.rows.length > 0) {
      console.log('Most used indexes:');
      indexStats.rows.forEach(idx => {
        console.log(`   ${idx.indexname}: ${idx.scans} scans, ${idx.tuples_read} tuples read`);
      });
    } else {
      console.log('No index usage statistics available yet (indexes need to be used first)');
    }
    
    console.log('\n✅ Performance index optimization complete!');
    console.log('🚀 Database queries should be significantly faster now.');
    
  } catch (error) {
    console.error('❌ Index Creation Error:', error.message);
  } finally {
    await pool.end();
  }
}

addPerformanceIndexes();
