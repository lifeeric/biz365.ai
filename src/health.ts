import type { Request, Response } from "express";
import { Pool } from "pg";

export async function health(req: Request, res: Response) {
  try {
    // Test database connection with detailed error logging
    console.log("Testing database connection...");
    console.log("DATABASE_URL:", process.env.DATABASE_URL);
    console.log("DB_HOST:", process.env.DB_HOST);
    console.log("DB_PORT:", process.env.DB_PORT);
    console.log("DB_NAME:", process.env.DB_NAME);
    console.log("DB_USER:", process.env.DB_USER);
    
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 1,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    const client = await pool.connect();
    const result = await client.query('SELECT 1 as test');
    client.release();
    await pool.end();

    console.log("Database connection successful!");
    return res.status(200).json({ 
      status: "ok", 
      db: "ok",
      timestamp: new Date().toISOString(),
      database: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        database: process.env.DB_NAME,
        user: process.env.DB_USER
      }
    });
  } catch (e: any) {
    console.error("Database connection failed:");
    console.error("Error message:", e.message);
    console.error("Error code:", e.code);
    console.error("Error detail:", e.detail);
    console.error("Error hint:", e.hint);
    console.error("Full error:", e);
    
    return res.status(503).json({ 
      status: "degraded", 
      db: "fail",
      error: {
        message: e.message,
        code: e.code,
        detail: e.detail,
        hint: e.hint
      },
      timestamp: new Date().toISOString(),
      database: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        database: process.env.DB_NAME,
        user: process.env.DB_USER
      }
    });
  }
}
