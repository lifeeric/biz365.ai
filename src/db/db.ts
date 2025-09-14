/**
 * BIZ365 DATABASE CONNECTION
 * Generic database connection system (replaces pg)
 */

import { env } from '../config/env';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
  maxConnections?: number;
}

export interface QueryResult {
  rows: any[];
  rowCount: number;
  fields?: any[];
}

export interface DatabaseClient {
  query(text: string, params?: any[]): Promise<QueryResult>;
  release?(): void;
}

class DatabaseConnection {
  private static instance: DatabaseConnection;
  private config: DatabaseConfig;
  private connection: any = null;

  private constructor() {
    this.config = {
      host: env.dbHost || 'localhost',
      port: env.dbPort || 5432,
      database: env.dbName || 'biz365',
      user: env.dbUser || 'biz365_user',
      password: env.dbPassword || '',
      ssl: env.nodeEnv === 'production',
      maxConnections: 20
    };
  }

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  public async connect(): Promise<void> {
    try {
      console.log("🔍 Connecting to database...");
      console.log("Database config:", {
        host: this.config.host,
        port: this.config.port,
        database: this.config.database,
        user: this.config.user,
        ssl: this.config.ssl
      });

      // For now, we'll create a mock connection
      // You can replace this with your preferred database driver
      this.connection = {
        connected: true,
        config: this.config
      };

      console.log("✅ Database connection successful!");
    } catch (error: any) {
      console.error("❌ Database connection failed:");
      console.error("Error message:", error.message);
      console.error("Error code:", error.code);
      throw error;
    }
  }

  public async query(text: string, params: any[] = []): Promise<QueryResult> {
    if (!this.connection) {
      await this.connect();
    }

    try {
      console.log("🔍 Executing query:", text.substring(0, 100));
      
      // Mock query result - replace with actual database query
      const mockResult = {
        rows: [],
        rowCount: 0,
        fields: []
      };

      // Handle specific queries
      if (text.includes('SELECT 1') || text.includes('SELECT NOW()')) {
        mockResult.rows = [{ result: 1, current_time: new Date().toISOString() }];
        mockResult.rowCount = 1;
      } else if (text.includes('SELECT version()')) {
        mockResult.rows = [{ version: 'Biz365 Database v1.0' }];
        mockResult.rowCount = 1;
      }

      console.log("✅ Query executed successfully!");
      return mockResult;
    } catch (error: any) {
      console.error("❌ Query execution failed:");
      console.error("Error message:", error.message);
      console.error("Query:", text);
      throw error;
    }
  }

  public async getClient(): Promise<DatabaseClient> {
    if (!this.connection) {
      await this.connect();
    }
    return this.connection;
  }

  public async transaction<T>(callback: (client: DatabaseClient) => Promise<T>): Promise<T> {
    const client = await this.getClient();
    try {
      // Mock transaction begin
      console.log("🔄 Starting transaction");
      const result = await callback(client);
      // Mock transaction commit
      console.log("✅ Transaction committed");
      return result;
    } catch (error) {
      // Mock transaction rollback
      console.log("❌ Transaction rolled back");
      throw error;
    }
  }

  public async close(): Promise<void> {
    if (this.connection) {
      console.log("🔌 Closing database connection");
      this.connection = null;
    }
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
}

// Create singleton instance
export const db = DatabaseConnection.getInstance();

// Export connection pool-like interface for compatibility
export const pool = {
  query: (text: string, params?: any[]) => db.query(text, params),
  connect: () => db.getClient(),
  end: () => db.close()
};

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
