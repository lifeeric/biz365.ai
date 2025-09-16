const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function optimizeQueries() {
  try {
    console.log('🚀 Query Optimization Analysis...\n');
    
    // Test current query performance
    console.log('📊 Testing current query performance...\n');
    
    const testQueries = [
      {
        name: 'NFC Tag Lookup (UID)',
        query: "SELECT * FROM app.nfc_tags WHERE uid = 'BZR7VDQF' AND is_active = true",
        description: 'Most critical for NFC redirects'
      },
      {
        name: 'User Email Lookup',
        query: "SELECT * FROM app.users WHERE email = 'admin@biz365.ai' AND email_verified_at IS NOT NULL",
        description: 'Critical for authentication'
      },
      {
        name: 'OTP Validation',
        query: "SELECT * FROM app.otp_requests WHERE email = 'test@example.com' AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1",
        description: 'Critical for OTP verification'
      },
      {
        name: 'Organization NFC Tags Count',
        query: "SELECT COUNT(*) FROM app.nfc_tags WHERE organization_id = (SELECT id FROM app.organizations LIMIT 1) AND is_active = true",
        description: 'Multi-tenant analytics'
      },
      {
        name: 'Recent NFC Scans',
        query: "SELECT * FROM app.nfc_scans WHERE scan_timestamp > NOW() - INTERVAL '1 hour' ORDER BY scan_timestamp DESC LIMIT 10",
        description: 'Analytics dashboard'
      }
    ];
    
    const results = [];
    
    for (const test of testQueries) {
      try {
        const startTime = Date.now();
        const result = await pool.query(test.query);
        const duration = Date.now() - startTime;
        
        results.push({
          name: test.name,
          duration,
          description: test.description,
          rowCount: result.rows.length
        });
        
        console.log(`📈 ${test.name}: ${duration}ms (${result.rows.length} rows)`);
      } catch (error) {
        console.log(`❌ ${test.name}: Error - ${error.message}`);
        results.push({
          name: test.name,
          duration: -1,
          description: test.description,
          error: error.message
        });
      }
    }
    
    // Analyze query performance
    console.log('\n📊 Performance Analysis:\n');
    
    const slowQueries = results.filter(r => r.duration > 100);
    const fastQueries = results.filter(r => r.duration > 0 && r.duration <= 100);
    
    console.log(`✅ Fast queries (≤100ms): ${fastQueries.length}`);
    fastQueries.forEach(q => {
      console.log(`   ${q.name}: ${q.duration}ms`);
    });
    
    if (slowQueries.length > 0) {
      console.log(`\n⚠️ Slow queries (>100ms): ${slowQueries.length}`);
      slowQueries.forEach(q => {
        console.log(`   ${q.name}: ${q.duration}ms - ${q.description}`);
      });
    }
    
    // Check existing indexes
    console.log('\n🔍 Checking existing indexes...\n');
    
    const existingIndexes = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        indexname,
        indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app'
      AND tablename IN ('nfc_tags', 'users', 'otp_requests', 'nfc_scans')
      ORDER BY tablename, indexname
    `);
    
    console.log('Current indexes for critical tables:');
    existingIndexes.rows.forEach(idx => {
      console.log(`   ${idx.tablename}.${idx.indexname}`);
    });
    
    // Check table statistics
    console.log('\n📈 Table statistics...\n');
    
    const tableStats = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        n_tup_ins as inserts,
        n_tup_upd as updates,
        n_tup_del as deletes,
        n_live_tup as live_tuples,
        n_dead_tup as dead_tuples
      FROM pg_stat_user_tables 
      WHERE schemaname = 'app'
      AND tablename IN ('nfc_tags', 'users', 'otp_requests', 'nfc_scans')
      ORDER BY n_live_tup DESC
    `);
    
    tableStats.rows.forEach(table => {
      console.log(`${table.tablename}:`);
      console.log(`   Live tuples: ${table.live_tuples}`);
      console.log(`   Dead tuples: ${table.dead_tuples}`);
      console.log(`   Inserts: ${table.inserts}, Updates: ${table.updates}, Deletes: ${table.deletes}`);
    });
    
    // Recommendations
    console.log('\n💡 Performance Recommendations:\n');
    
    if (slowQueries.length > 0) {
      console.log('1. Database Indexes (requires superuser):');
      console.log('   - Add indexes on frequently queried columns');
      console.log('   - Consider partial indexes for active records');
      console.log('   - Add composite indexes for multi-column queries');
    }
    
    console.log('2. Query Optimization:');
    console.log('   - Use LIMIT clauses for large result sets');
    console.log('   - Add WHERE clauses to filter early');
    console.log('   - Consider query result caching');
    
    console.log('3. Application-Level Optimizations:');
    console.log('   - Implement Redis caching for frequent queries');
    console.log('   - Use connection pooling effectively');
    console.log('   - Add query timeout handling');
    
    console.log('4. Database Maintenance:');
    console.log('   - Run VACUUM ANALYZE regularly');
    console.log('   - Monitor dead tuple accumulation');
    console.log('   - Consider partitioning for large tables');
    
    console.log('\n✅ Query optimization analysis complete!');
    
  } catch (error) {
    console.error('❌ Optimization Error:', error.message);
  } finally {
    await pool.end();
  }
}

optimizeQueries();
