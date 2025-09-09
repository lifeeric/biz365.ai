import { Pool } from 'pg';
import { env } from '../config/env';

export const pool = new Pool({ connectionString: env.databaseUrl, max: 10 });

export async function pingDb() {
  const { rows } = await pool.query('select 1');
  return rows[0];
}
