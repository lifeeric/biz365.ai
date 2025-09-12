import type { Request, Response } from "express";

// OPTIONAL: plug your DB client here to verify connectivity.
// Example with Prisma:
// import { prisma } from "./lib/prisma";
// Example with pg:
// import { Pool } from "pg"; const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function health(req: Request, res: Response) {
  try {
    // Minimal: no DB check (always OK)
    // return res.status(200).json({ status: "ok" });

    // Recommended: light DB ping (comment out if you don't want it)
    // await prisma.$queryRaw`SELECT 1`             // Prisma
    // await pool.query("SELECT 1");                // pg
    return res.status(200).json({ status: "ok", db: "ok" });
  } catch (e) {
    return res.status(503).json({ status: "degraded", db: "fail" });
  }
}
