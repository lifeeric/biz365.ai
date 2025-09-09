import { readFileSync, readdirSync } from 'fs';
import path from 'path';
import { pool } from '../src/db/pg';

async function run() {
  const dir = path.resolve('db/migrations');
  const files = readdirSync(dir).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
  await pool.query(`create table if not exists app_migrations(id text primary key, ran_at timestamptz default now())`);
  for (const f of files) {
    const id = f.split('.')[0];
    const done = await pool.query(`select 1 from app_migrations where id=$1`, [id]);
    if (done.rowCount) { console.log('skip', id); continue; }
    const sql = readFileSync(path.join(dir, f), 'utf8');
    console.log('apply', id);
    await pool.query('begin');
    try {
      await pool.query(sql);
      await pool.query(`insert into app_migrations(id) values ($1)`, [id]);
      await pool.query('commit');
    } catch (e) {
      await pool.query('rollback');
      throw e;
    }
  }
  await pool.end();
  console.log('migrations complete');
}
run().catch(e => { console.error(e); process.exit(1); });
