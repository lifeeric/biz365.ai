/**
 * Database Query Optimizer
 * Provides utilities for optimizing database queries and performance
 */

import { pool } from '../db/pg';
import { smartRedisService } from '../services/smart-redis';

interface QueryOptions {
  cache?: boolean;
  cacheTtl?: number;
  explain?: boolean;
  timeout?: number;
}

interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
  executionTime: number;
  cached: boolean;
}

/**
 * Optimized query executor with caching and performance monitoring
 */
export class QueryOptimizer {
  private static instance: QueryOptimizer;
  
  private constructor() {}
  
  static getInstance(): QueryOptimizer {
    if (!QueryOptimizer.instance) {
      QueryOptimizer.instance = new QueryOptimizer();
    }
    return QueryOptimizer.instance;
  }

  /**
   * Execute a query with optimization features
   */
  async executeQuery<T = any>(
    query: string, 
    params: any[] = [], 
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    const { cache = true, cacheTtl = 300, explain = false } = options;
    
    // Generate cache key
    const cacheKey = `query:${Buffer.from(query + JSON.stringify(params)).toString('base64')}`;
    
    // Try to get from cache first
    if (cache && smartRedisService.isRedisConnected()) {
      try {
        const cached = await smartRedisService.getCache(cacheKey);
        if (cached) {
          return {
            ...cached,
            executionTime: Date.now() - startTime,
            cached: true
          };
        }
      } catch (error) {
        console.warn('Cache read error:', error);
      }
    }
    
    try {
      // Add EXPLAIN if requested
      const finalQuery = explain ? `EXPLAIN (ANALYZE, BUFFERS) ${query}` : query;
      
      // Execute query with timeout
      const result = await pool.query(finalQuery, params);
      const executionTime = Date.now() - startTime;
      
      const queryResult: QueryResult<T> = {
        rows: result.rows,
        rowCount: result.rowCount || 0,
        executionTime,
        cached: false
      };
      
      // Cache the result if caching is enabled
      if (cache && smartRedisService.isRedisConnected()) {
        try {
          await smartRedisService.setCache(cacheKey, queryResult, cacheTtl);
        } catch (error) {
          console.warn('Cache write error:', error);
        }
      }
      
      return queryResult;
    } catch (error) {
      console.error('Query execution error:', error);
      throw error;
    }
  }

  /**
   * Execute a query with pagination
   */
  async executePaginatedQuery<T = any>(
    query: string,
    params: any[] = [],
    page: number = 1,
    limit: number = 20,
    options: QueryOptions = {}
  ): Promise<{
    data: T[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
    executionTime: number;
  }> {
    const offset = (page - 1) * limit;
    
    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM (${query}) as count_query`;
    const countResult = await this.executeQuery(countQuery, params, { ...options, cache: false });
    const total = parseInt(countResult.rows[0].total);
    
    // Get paginated data
    const paginatedQuery = `${query} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    const dataResult = await this.executeQuery<T>(
      paginatedQuery, 
      [...params, limit, offset], 
      options
    );
    
    const totalPages = Math.ceil(total / limit);
    
    return {
      data: dataResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      },
      executionTime: dataResult.executionTime
    };
  }

  /**
   * Execute a query with connection pooling optimization
   */
  async executeWithPool<T = any>(
    query: string,
    params: any[] = [],
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    const client = await pool.connect();
    
    try {
      const startTime = Date.now();
      const result = await client.query(query, params);
      const executionTime = Date.now() - startTime;
      
      return {
        rows: result.rows,
        rowCount: result.rowCount || 0,
        executionTime,
        cached: false
      };
    } finally {
      client.release();
    }
  }

  /**
   * Execute multiple queries in a transaction
   */
  async executeTransaction<T = any>(
    queries: Array<{ query: string; params: any[] }>,
    options: QueryOptions = {}
  ): Promise<QueryResult<T>[]> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const results: QueryResult<T>[] = [];
      
      for (const { query, params } of queries) {
        const startTime = Date.now();
        const result = await client.query(query, params);
        const executionTime = Date.now() - startTime;
        
        results.push({
          rows: result.rows,
          rowCount: result.rowCount || 0,
          executionTime,
          cached: false
        });
      }
      
      await client.query('COMMIT');
      return results;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

/**
 * Database index manager
 */
export class IndexManager {
  private static instance: IndexManager;
  
  private constructor() {}
  
  static getInstance(): IndexManager {
    if (!IndexManager.instance) {
      IndexManager.instance = new IndexManager();
    }
    return IndexManager.instance;
  }

  /**
   * Create optimized indexes for common queries
   */
  async createOptimizedIndexes(): Promise<void> {
    const indexes = [
      // Users table indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email ON app.users(email) WHERE deleted_at IS NULL',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_at ON app.users(created_at)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_verified ON app.users(email_verified_at) WHERE email_verified_at IS NOT NULL',
      
      // OTP requests indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_requests_email ON app.otp_requests(email)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_requests_expires_at ON app.otp_requests(expires_at)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_requests_created_at ON app.otp_requests(created_at)',
      
      // NFC tags indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_uid ON app.nfc_tags(uid)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_user_id ON app.nfc_tags(user_id)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_created_at ON app.nfc_tags(created_at)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_active ON app.nfc_tags(active) WHERE active = true',
      
      // NFC redirects indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_redirects_uid ON app.nfc_redirects(uid)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_redirects_created_at ON app.nfc_redirects(created_at)',
      
      // Composite indexes for common query patterns
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_verified_created ON app.users(email, email_verified_at, created_at) WHERE deleted_at IS NULL',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_user_active ON app.nfc_tags(user_id, active, created_at)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_requests_email_purpose ON app.otp_requests(email, purpose, created_at)'
    ];

    for (const indexQuery of indexes) {
      try {
        await pool.query(indexQuery);
        console.log(`Created index: ${indexQuery.split('idx_')[1]?.split(' ')[0]}`);
      } catch (error) {
        console.error(`Error creating index: ${error}`);
      }
    }
  }

  /**
   * Analyze table statistics
   */
  async analyzeTables(): Promise<void> {
    const tables = ['app.users', 'app.otp_requests', 'app.nfc_tags', 'app.nfc_redirects'];
    
    for (const table of tables) {
      try {
        await pool.query(`ANALYZE ${table}`);
        console.log(`Analyzed table: ${table}`);
      } catch (error) {
        console.error(`Error analyzing table ${table}:`, error);
      }
    }
  }

  /**
   * Get index usage statistics
   */
  async getIndexStats(): Promise<any[]> {
    const query = `
      SELECT 
        schemaname,
        tablename,
        indexname,
        idx_scan,
        idx_tup_read,
        idx_tup_fetch
      FROM pg_stat_user_indexes
      WHERE schemaname = 'app'
      ORDER BY idx_scan DESC;
    `;
    
    const result = await pool.query(query);
    return result.rows;
  }

  /**
   * Get slow query statistics
   */
  async getSlowQueries(): Promise<any[]> {
    const query = `
      SELECT 
        query,
        calls,
        total_time,
        mean_time,
        rows
      FROM pg_stat_statements
      WHERE mean_time > 1000
      ORDER BY mean_time DESC
      LIMIT 10;
    `;
    
    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.warn('pg_stat_statements not available:', error);
      return [];
    }
  }
}

/**
 * Query performance monitor
 */
export class QueryMonitor {
  private static instance: QueryMonitor;
  private slowQueryThreshold: number = 1000; // 1 second
  
  private constructor() {}
  
  static getInstance(): QueryMonitor {
    if (!QueryMonitor.instance) {
      QueryMonitor.instance = new QueryMonitor();
    }
    return QueryMonitor.instance;
  }

  /**
   * Monitor query performance
   */
  async monitorQuery<T = any>(
    query: string,
    params: any[] = [],
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    const optimizer = QueryOptimizer.getInstance();
    const result = await optimizer.executeQuery(query, params, options);
    
    // Log slow queries
    if (result.executionTime > this.slowQueryThreshold) {
      console.warn(`Slow query detected (${result.executionTime}ms):`, {
        query: query.substring(0, 100) + '...',
        params,
        executionTime: result.executionTime
      });
      
      // Store slow query metrics
      if (smartRedisService.isRedisConnected()) {
        await smartRedisService.incrementCounter('slow_queries', 1);
        await smartRedisService.setCache(
          `slow_query:${Date.now()}`,
          { query, params, executionTime: result.executionTime },
          3600
        );
      }
    }
    
    return result;
  }

  /**
   * Get performance metrics
   */
  async getPerformanceMetrics(): Promise<any> {
    const metrics = {
      slowQueries: await smartRedisService.getCounter('slow_queries'),
      totalQueries: await smartRedisService.getCounter('total_queries'),
      cacheHits: await smartRedisService.getCounter('cache_hits'),
      cacheMisses: await smartRedisService.getCounter('cache_misses')
    };
    
    return metrics;
  }
}

// Export singleton instances
export const queryOptimizer = QueryOptimizer.getInstance();
export const indexManager = IndexManager.getInstance();
export const queryMonitor = QueryMonitor.getInstance();

export default {
  queryOptimizer,
  indexManager,
  queryMonitor
};
