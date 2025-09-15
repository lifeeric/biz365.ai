const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function analyzePerformance() {
  try {
    console.log('🔍 Analyzing Database Performance...\n');
    
    // Check slow queries
    console.log('1️⃣ Checking for slow queries...');
    const slowQueries = await pool.query(`
      SELECT query, mean_time, calls, total_time
      FROM pg_stat_statements 
      WHERE mean_time > 1000 
      ORDER BY mean_time DESC 
      LIMIT 5
    `);
    
    if (slowQueries.rows.length > 0) {
      console.log('⚠️ Slow queries found:');
      slowQueries.rows.forEach((q, i) => {
        console.log(`   ${i+1}. Mean time: ${q.mean_time}ms, Calls: ${q.calls}`);
        console.log(`      Query: ${q.query.substring(0, 100)}...`);
      });
    } else {
      console.log('✅ No slow queries detected');
    }
    
    // Check table sizes
    console.log('\n2️⃣ Checking table sizes...');
    const tableSizes = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
        pg_total_relation_size(schemaname||'.'||tablename) as size_bytes
      FROM pg_tables 
      WHERE schemaname = 'app'
      ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
    `);
    
    console.log('📊 Table sizes:');
    tableSizes.rows.forEach(table => {
      console.log(`   ${table.tablename}: ${table.size}`);
    });
    
    // Check indexes
    console.log('\n3️⃣ Checking indexes...');
    const indexes = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        indexname,
        indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app'
      ORDER BY tablename, indexname
    `);
    
    console.log('🔍 Current indexes:');
    indexes.rows.forEach(idx => {
      console.log(`   ${idx.tablename}.${idx.indexname}`);
    });
    
    // Check connection count
    console.log('\n4️⃣ Checking connections...');
    const connections = await pool.query(`
      SELECT 
        state,
        COUNT(*) as count
      FROM pg_stat_activity 
      WHERE datname = 'postgres'
      GROUP BY state
    `);
    
    console.log('🔗 Database connections:');
    connections.rows.forEach(conn => {
      console.log(`   ${conn.state}: ${conn.count}`);
    });
    
    // Test query performance
    console.log('\n5️⃣ Testing query performance...');
    
    const startTime = Date.now();
    await pool.query('SELECT COUNT(*) FROM app.users');
    const userQueryTime = Date.now() - startTime;
    console.log(`   Users count query: ${userQueryTime}ms`);
    
    const startTime2 = Date.now();
    await pool.query('SELECT COUNT(*) FROM app.nfc_tags WHERE is_active = true');
    const nfcQueryTime = Date.now() - startTime2;
    console.log(`   NFC tags query: ${nfcQueryTime}ms`);
    
    const startTime3 = Date.now();
    await pool.query(`
      SELECT u.*, o.step_data 
      FROM app.users u 
      LEFT JOIN app.user_onboarding_steps o ON u.id = o.user_id 
      WHERE u.email = 'admin@biz365.ai'
    `);
    const complexQueryTime = Date.now() - startTime3;
    console.log(`   Complex user query: ${complexQueryTime}ms`);
    
    console.log('\n📈 Performance Analysis Complete!');
    
  } catch (error) {
    console.error('❌ Analysis Error:', error.message);
  } finally {
    await pool.end();
  }
}

analyzePerformance();
