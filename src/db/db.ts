/**
 * BIZ365 DATABASE CONNECTION
 * PostgreSQL database connection system using pg library
 */

import { Pool, PoolClient, QueryResult as PGQueryResult } from 'pg';
import { env } from '../config/env';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean | { rejectUnauthorized: boolean };
  maxConnections?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
}

export type QueryResult = PGQueryResult;
export type DatabaseClient = PoolClient;

class DatabaseConnection {
  private static instance: DatabaseConnection;
  private config: DatabaseConfig;
  private pool: Pool;

  private constructor() {
    // Parse DATABASE_URL if individual variables are not set
    let host = env.dbHost;
    let port = env.dbPort;
    let database = env.dbName;
    let user = env.dbUser;
    let password = env.dbPassword;

    // If individual variables are undefined, parse from DATABASE_URL
    if (!host || !port || !database || !user) {
      const url = new URL(env.databaseUrl);
      host = host || url.hostname;
      port = port || Number(url.port) || 5432;
      database = database || url.pathname.slice(1); // Remove leading slash
      user = user || url.username;
      password = password || url.password;
    }

    this.config = {
      host: host || 'localhost',
      port: port || 5432,
      database: database || 'biz365',
      user: user || 'biz365_user',
      password: password || '',
      maxConnections: 20, // Increased from default
      idleTimeoutMillis: 30000, // 30 seconds
      connectionTimeoutMillis: 2000, // 2 seconds
      ssl: false // Disable SSL - server doesn't support it
    };

    // Create PostgreSQL connection pool
    this.pool = new Pool({
      host: this.config.host,
      port: this.config.port,
      database: this.config.database,
      user: this.config.user,
      password: this.config.password,
      ssl: this.config.ssl,
      max: this.config.maxConnections,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
      statement_timeout: 30000,
      query_timeout: 25000,
    });

    // Handle pool errors
    this.pool.on('error', (err: Error, client: PoolClient) => {
      console.error('Unexpected error on idle client', err);
      process.exit(-1);
    });

    this.pool.on('connect', (client: PoolClient) => {
      console.log('New client connected to PostgreSQL database');
    });
  }

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  public async connect(): Promise<void> {
    try {
      console.log("🔍 Connecting to PostgreSQL database...");
      console.log("Database config:", {
        host: this.config.host,
        port: this.config.port,
        database: this.config.database,
        user: this.config.user,
        ssl: this.config.ssl
      });

      // Test the connection
      const client = await this.pool.connect();
      await client.query('SELECT 1');
      client.release();

      console.log("✅ PostgreSQL database connection successful!");
    } catch (error: any) {
      console.error("❌ PostgreSQL database connection failed:");
      console.error("Error message:", error.message);
      console.error("Error code:", error.code);
      console.error("Error detail:", error.detail);
      console.error("Error hint:", error.hint);
      throw error;
    }
  }

  public async query(text: string, params: any[] = []): Promise<QueryResult> {
    try {
      console.log("🔍 Executing PostgreSQL query:", text.substring(0, 100));
      
      const result = await this.pool.query(text, params);
      
      console.log("✅ PostgreSQL query executed successfully!");
      return result;
    } catch (error: any) {
      console.error("❌ PostgreSQL query execution failed:");
      console.error("Error message:", error.message);
      console.error("Error code:", error.code);
      console.error("Query:", text);
      throw error;
    }
  }

  public async getClient(): Promise<DatabaseClient> {
    return await this.pool.connect();
  }

  public async transaction<T>(callback: (client: DatabaseClient) => Promise<T>): Promise<T> {
    const client = await this.getClient();
    try {
      console.log("🔄 Starting PostgreSQL transaction");
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      console.log("✅ PostgreSQL transaction committed");
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      console.log("❌ PostgreSQL transaction rolled back");
      throw error;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    console.log("🔌 Closing PostgreSQL database connection");
    await this.pool.end();
  }

  public async ping(): Promise<boolean> {
    try {
      const result = await this.query('SELECT 1');
      return result.rows.length > 0;
    } catch (error) {
      return false;
    }
  }

  public getConfig(): DatabaseConfig {
    return { ...this.config };
  }

  public getPool(): Pool {
    return this.pool;
  }
}

// Create singleton instance
export const db = DatabaseConnection.getInstance();

// Export connection pool-like interface for compatibility
export const pool = db.getPool();

// Export ping function for health checks
export async function pingDb(): Promise<any> {
  try {
    console.log("🔍 Testing database connection...");
    const result = await db.query('SELECT 1');
    console.log("✅ Database connection successful!");
    return result.rows[0];
  } catch (error: any) {
    console.error("❌ Database connection failed:");
    console.error("Error message:", error.message);
    console.error("Error code:", error.code);
    console.error("Full error:", error);
    throw error;
  }
}

export default db;
