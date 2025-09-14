import { Pool } from 'pg';
import { env } from '../config/env';

export const pool = new Pool({ connectionString: env.databaseUrl, max: 10 });

export async function pingDb() {
  try {
    console.log("🔍 Testing database connection...");
    console.log("DATABASE_URL:", env.databaseUrl);
    console.log("Connection pool config:", {
      host: pool.options.host,
      port: pool.options.port,
      database: pool.options.database,
      user: pool.options.user
    });
    
    const { rows } = await pool.query('select 1');
    console.log("✅ Database connection successful!");
    return rows[0];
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
