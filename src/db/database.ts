/**
 * BIZ365 DATABASE CONNECTION & QUERY UTILITIES
 * TypeScript PostgreSQL connection pool and query helpers
 */

import { Pool, PoolClient, QueryResult } from 'pg';
import { config } from 'dotenv';

// Load environment variables
config();

// Database configuration
const dbConfig = {
  host: process.env.POSTGRES_HOST || process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || process.env.DB_PORT || '5432'),
  database: process.env.POSTGRES_DB || process.env.DB_NAME || 'biz365_prod',
  user: process.env.POSTGRES_USER || process.env.DB_USER || 'biz365_user',
  password: process.env.POSTGRES_PASSWORD || process.env.DB_PASSWORD,
  
  // Connection pool settings
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // Return error after 2 seconds if connection could not be established
  ssl: process.env.NODE_ENV === 'production' ? {
    rejectUnauthorized: false,
    sslmode: 'require'
  } : false,
  
  // Application name for monitoring
  application_name: 'biz365-backend',
  
  // Statement timeout (30 seconds)
  statement_timeout: 30000,
  
  // Query timeout (25 seconds)
  query_timeout: 25000,
};

// Create connection pool
export const pool = new Pool(dbConfig);

// Handle pool errors
pool.on('error', (err: Error, client: PoolClient) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Handle pool connect
pool.on('connect', (client: PoolClient) => {
  console.log('New client connected to database');
});

// Handle pool acquire
pool.on('acquire', (client: PoolClient) => {
  console.log('Client acquired from pool');
});

// Handle pool remove
pool.on('remove', (client: PoolClient) => {
  console.log('Client removed from pool');
});

/**
 * Execute a query with error handling
 */
export async function query(text: string, params: any[] = []): Promise<QueryResult<any>> {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Executed query', { text: text.substring(0, 100), duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

/**
 * Execute a query within a transaction
 */
export async function transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get a client from the pool for custom operations
 */
export async function getClient(): Promise<PoolClient> {
  return await pool.connect();
}

/**
 * Close all connections in the pool
 */
export async function closePool(): Promise<void> {
  await pool.end();
  console.log('Database pool closed');
}

/**
 * Test database connection
 */
export async function testConnection() {
  try {
    const result = await query('SELECT NOW() as current_time, version() as postgres_version');
    return {
      connected: true,
      timestamp: result.rows[0].current_time,
      version: result.rows[0].postgres_version,
      pool: {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount
      }
    };
  } catch (error: any) {
    return {
      connected: false,
      error: error.message
    };
  }
}

/**
 * Get database health status
 */
export async function getHealthStatus() {
  try {
    // Test basic connectivity
    await query('SELECT 1');
    
    // Get database size
    const sizeResult = await query(`
      SELECT pg_size_pretty(pg_database_size(current_database())) as database_size
    `);
    
    // Get connection count
    const connResult = await query(`
      SELECT count(*) as active_connections 
      FROM pg_stat_activity 
      WHERE state = 'active'
    `);
    
    // Get table counts for key entities
    const tableCounts = await query(`
      SELECT 
        (SELECT count(*) FROM app.organizations WHERE deleted_at IS NULL) as organizations,
        (SELECT count(*) FROM app.users WHERE deleted_at IS NULL) as users,
        (SELECT count(*) FROM app.stores WHERE deleted_at IS NULL) as stores,
        (SELECT count(*) FROM app.nfc_tags WHERE deleted_at IS NULL) as nfc_tags,
        (SELECT count(*) FROM app.campaigns WHERE deleted_at IS NULL) as campaigns
    `);
    
    return {
      status: 'healthy',
      database_size: sizeResult.rows[0].database_size,
      active_connections: parseInt(connResult.rows[0].active_connections),
      pool_stats: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount
      },
      entity_counts: tableCounts.rows[0],
      timestamp: new Date().toISOString()
    };
  } catch (error: any) {
    return {
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Generate unique BizCode
 */
export async function generateBizCode(): Promise<string> {
  const result = await query('SELECT app.generate_bizcode() as bizcode');
  return result.rows[0].bizcode;
}

/**
 * Get organization by slug
 */
export async function getOrganizationBySlug(slug: string) {
  const result = await query(
    'SELECT * FROM app.organizations WHERE slug = $1 AND deleted_at IS NULL',
    [slug]
  );
  return result.rows[0] || null;
}

/**
 * Get user by email
 */
export async function getUserByEmail(email: string) {
  const result = await query(
    'SELECT * FROM app.users WHERE email = $1 AND deleted_at IS NULL',
    [email.toLowerCase()]
  );
  return result.rows[0] || null;
}

/**
 * Get NFC tag by UID
 */
export async function getNfcTagByUid(uid: string) {
  const result = await query(
    `SELECT nt.*, s.name as store_name, o.name as organization_name
     FROM app.nfc_tags nt
     LEFT JOIN app.stores s ON nt.store_id = s.id
     LEFT JOIN app.organizations o ON nt.organization_id = o.id
     WHERE nt.uid = $1 AND nt.deleted_at IS NULL AND nt.is_active = true`,
    [uid]
  );
  return result.rows[0] || null;
}

/**
 * Get NFC tag by BizCode
 */
export async function getNfcTagByBizCode(bizcode: string) {
  const result = await query(
    `SELECT nt.*, s.name as store_name, o.name as organization_name
     FROM app.nfc_tags nt
     LEFT JOIN app.stores s ON nt.store_id = s.id
     LEFT JOIN app.organizations o ON nt.organization_id = o.id
     WHERE nt.bizcode = $1 AND nt.deleted_at IS NULL AND nt.is_active = true`,
    [bizcode]
  );
  return result.rows[0] || null;
}

/**
 * Record NFC scan
 */
export async function recordNfcScan(scanData: {
  nfc_tag_id: string;
  client_ip?: string;
  user_agent?: string;
  country?: string;
  city?: string;
  device_type?: string;
  browser?: string;
  os?: string;
  referrer?: string;
  resolved_url?: string;
}) {
  const {
    nfc_tag_id,
    client_ip,
    user_agent,
    country,
    city,
    device_type,
    browser,
    os,
    referrer,
    resolved_url
  } = scanData;
  
  const result = await query(`
    INSERT INTO app.nfc_scans (
      nfc_tag_id, client_ip, user_agent, country, city,
      device_type, browser, os, referrer, resolved_url
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *
  `, [
    nfc_tag_id, client_ip, user_agent, country, city,
    device_type, browser, os, referrer, resolved_url
  ]);
  
  // Update scan count on NFC tag
  await query(`
    UPDATE app.nfc_tags 
    SET scan_count = scan_count + 1, last_scanned_at = NOW()
    WHERE id = $1
  `, [nfc_tag_id]);
  
  return result.rows[0];
}

/**
 * Get analytics data for dashboard
 */
export async function getDashboardAnalytics(organizationId: string, period: string = 'week') {
  const intervals = {
    day: "1 day",
    week: "7 days", 
    month: "30 days",
    year: "365 days"
  };
  
  const interval = intervals[period as keyof typeof intervals] || intervals.week;
  
  const result = await query(`
    WITH period_data AS (
      SELECT 
        COUNT(DISTINCT nt.id) as total_nfc_tags,
        COUNT(DISTINCT ns.id) as total_scans,
        COUNT(DISTINCT CASE WHEN ns.scan_timestamp >= NOW() - INTERVAL '${interval}' THEN ns.id END) as period_scans,
        COUNT(DISTINCT c.id) as total_campaigns,
        COUNT(DISTINCT CASE WHEN c.created_at >= NOW() - INTERVAL '${interval}' THEN c.id END) as period_campaigns
      FROM app.organizations o
      LEFT JOIN app.nfc_tags nt ON nt.organization_id = o.id AND nt.deleted_at IS NULL
      LEFT JOIN app.nfc_scans ns ON ns.nfc_tag_id = nt.id
      LEFT JOIN app.campaigns c ON c.organization_id = o.id AND c.deleted_at IS NULL
      WHERE o.id = $1 AND o.deleted_at IS NULL
    ),
    scan_trend AS (
      SELECT 
        DATE_TRUNC('day', ns.scan_timestamp) as scan_date,
        COUNT(*) as scan_count
      FROM app.nfc_tags nt
      JOIN app.nfc_scans ns ON ns.nfc_tag_id = nt.id
      WHERE nt.organization_id = $1 
        AND nt.deleted_at IS NULL
        AND ns.scan_timestamp >= NOW() - INTERVAL '${interval}'
      GROUP BY DATE_TRUNC('day', ns.scan_timestamp)
      ORDER BY scan_date
    )
    SELECT 
      pd.*,
      COALESCE(
        json_agg(
          json_build_object(
            'date', scan_date,
            'count', scan_count
          )
        ) FILTER (WHERE scan_date IS NOT NULL),
        '[]'::json
      ) as scan_trend
    FROM period_data pd
    CROSS JOIN scan_trend
    GROUP BY pd.total_nfc_tags, pd.total_scans, pd.period_scans, pd.total_campaigns, pd.period_campaigns
  `, [organizationId]);
  
  return result.rows[0] || {
    total_nfc_tags: 0,
    total_scans: 0,
    period_scans: 0,
    total_campaigns: 0,
    period_campaigns: 0,
    scan_trend: []
  };
}

/**
 * Ping database connection (for health checks)
 */
export async function pingDb(): Promise<void> {
  await query('SELECT 1');
}

// Export raw pool for advanced usage
export { pool as raw };

// Default export
export default {
  pool,
  query,
  transaction,
  getClient,
  closePool,
  testConnection,
  getHealthStatus,
  generateBizCode,
  getOrganizationBySlug,
  getUserByEmail,
  getNfcTagByUid,
  getNfcTagByBizCode,
  recordNfcScan,
  getDashboardAnalytics,
  pingDb,
  raw: pool
};
