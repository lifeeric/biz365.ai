/**
 * Database Optimization Script
 * Creates indexes, analyzes tables, and optimizes database performance
 */

import { pool } from '../src/db/pg';
import { indexManager, queryOptimizer } from '../src/utils/queryOptimizer';

async function optimizeDatabase() {
  console.log('🚀 Starting database optimization...');
  
  try {
    // Test database connection
    await pool.query('SELECT 1');
    console.log('✅ Database connection successful');
    
    // Create optimized indexes
    console.log('📊 Creating optimized indexes...');
    await indexManager.createOptimizedIndexes();
    console.log('✅ Indexes created successfully');
    
    // Analyze tables for better query planning
    console.log('🔍 Analyzing table statistics...');
    await indexManager.analyzeTables();
    console.log('✅ Table analysis completed');
    
    // Get index statistics
    console.log('📈 Retrieving index usage statistics...');
    const indexStats = await indexManager.getIndexStats();
    console.log('Index Statistics:', indexStats);
    
    // Get slow query statistics
    console.log('🐌 Checking for slow queries...');
    const slowQueries = await indexManager.getSlowQueries();
    if (slowQueries.length > 0) {
      console.log('Slow queries found:', slowQueries);
    } else {
      console.log('✅ No slow queries detected');
    }
    
    // Test query optimization
    console.log('🧪 Testing query optimization...');
    const testResult = await queryOptimizer.executeQuery(
      'SELECT COUNT(*) as user_count FROM app.users WHERE deleted_at IS NULL',
      [],
      { cache: true, cacheTtl: 300 }
    );
    console.log('Test query result:', testResult);
    
    console.log('🎉 Database optimization completed successfully!');
    
  } catch (error) {
    console.error('❌ Database optimization failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run optimization if this script is executed directly
if (require.main === module) {
  optimizeDatabase();
}

export default optimizeDatabase;
