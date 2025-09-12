import { readFileSync, readdirSync } from 'fs';
import path from 'path';
import { pool } from '../src/db/pg';
import { env } from '../src/config/env';

async function run() {
  console.log('Starting database migrations...');
  console.log('Database URL:', env.databaseUrl.replace(/\/\/.*@/, '//***:***@')); // Hide credentials in logs
  
  try {
    // Test database connection first
    await pool.query('SELECT 1');
    console.log('Database connection successful');
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }

  const dir = path.resolve('db/migrations');
  const files = readdirSync(dir).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
  
  if (files.length === 0) {
    console.log('No migration files found in db/migrations');
    return;
  }

  console.log(`Found ${files.length} migration files`);
  
  await pool.query(`create table if not exists app_migrations(id text primary key, ran_at timestamptz default now())`);
  
  for (const f of files) {
    const id = f.split('.')[0];
    const done = await pool.query(`select 1 from app_migrations where id=$1`, [id]);
    if (done.rowCount) { 
      console.log('✓ skip', id); 
      continue; 
    }
    
    const sql = readFileSync(path.join(dir, f), 'utf8');
    console.log('→ apply', id);
    
    await pool.query('begin');
    try {
      await pool.query(sql);
      await pool.query(`insert into app_migrations(id) values ($1)`, [id]);
      await pool.query('commit');
      console.log('✓ completed', id);
    } catch (e) {
      await pool.query('rollback');
      console.error('✗ failed', id, e);
      throw e;
    }
  }
  
  await pool.end();
  console.log('✓ All migrations completed successfully');
}

run().catch(e => { 
  console.error('Migration failed:', e); 
  process.exit(1); 
});
