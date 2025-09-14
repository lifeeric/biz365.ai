import { db, pool } from './db';
import { env } from '../config/env';

// Export the new database connection as pool for compatibility
export { pool };

export async function pingDb() {
  try {
    console.log("🔍 Testing database connection...");
    console.log("DATABASE_URL:", env.databaseUrl);
    console.log("Connection pool config:", {
      host: env.dbHost,
      port: env.dbPort,
      database: env.dbName,
      user: env.dbUser
    });
    
    const result = await db.query('SELECT 1');
    console.log("✅ Database connection successful!");
    return result.rows[0];
  } catch (error: any) {
    console.error("❌ Database connection failed:");
    console.error("Error message:", error.message);
    console.error("Error code:", error.code);
    console.error("Error detail:", error.detail);
    console.error("Error hint:", error.hint);
    console.error("Full error:", error);
    throw error;
  }
}
