/**
 * Auto-Migration System
 * Runs database migrations automatically on server startup
 * Ensures all schema changes are applied in correct order
 */

import { readFileSync, readdirSync, existsSync } from 'fs';
import path from 'path';
import { pool } from '../db/pg';

interface MigrationResult {
  success: boolean;
  applied: number;
  skipped: number;
  failed: string[];
}

/**
 * Run all pending database migrations
 * Executes migrations in alphabetical order with transaction safety
 */
export async function runMigrations(): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: true,
    applied: 0,
    skipped: 0,
    failed: []
  };

  try {
    console.log('🔄 Starting database migration system...');

    // Create migrations tracking table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.app_migrations (
        id TEXT PRIMARY KEY,
        ran_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('✅ Migration tracking table ready');

    // Get migrations directory path
    const migrationsDir = path.resolve(__dirname, '../../migrations');

    if (!existsSync(migrationsDir)) {
      console.log('⚠️  No migrations directory found, skipping...');
      return result;
    }

    // Get all SQL files and sort alphabetically
    // This ensures: 000_* → 016_* → 20240130* → add-*
    const files = readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort(); // Alphabetical sort is CRITICAL for dependency order

    if (files.length === 0) {
      console.log('ℹ️  No migration files found');
      return result;
    }

    console.log(`📋 Found ${files.length} migration files`);
    console.log('🔍 Migration execution order:');
    files.slice(0, 5).forEach((f, i) => console.log(`   ${i + 1}. ${f}`));
    if (files.length > 5) console.log(`   ... and ${files.length - 5} more`);

    // Process each migration in order
    for (const filename of files) {
      const id = filename.replace('.sql', '');

      // Check if already applied
      const { rowCount } = await pool.query(
        'SELECT 1 FROM public.app_migrations WHERE id = $1',
        [id]
      );

      if (rowCount && rowCount > 0) {
        result.skipped++;
        console.log(`  ✓ ${id} (already applied)`);
        continue;
      }

      // Read migration SQL
      const sql = readFileSync(path.join(migrationsDir, filename), 'utf8');
      console.log(`  ⏳ Applying ${id}...`);

      // Execute migration in transaction
      await pool.query('BEGIN');
      try {
        // Execute the migration SQL
        await pool.query(sql);

        // Record migration as completed
        await pool.query(
          'INSERT INTO public.app_migrations (id) VALUES ($1)',
          [id]
        );

        await pool.query('COMMIT');
        result.applied++;
        console.log(`  ✅ ${id} completed successfully`);
      } catch (error: any) {
        await pool.query('ROLLBACK');
        result.success = false;
        result.failed.push(id);

        console.error(`  ❌ ${id} failed:`, error.message);
        console.error('     SQL Error Code:', error.code);
        console.error('     Error Detail:', error.detail || 'N/A');
        console.error('     Error Hint:', error.hint || 'N/A');

        // Stop on first error to prevent cascading failures
        throw new Error(`Migration ${id} failed: ${error.message}`);
      }
    }

    if (result.applied > 0) {
      console.log(`✅ Successfully applied ${result.applied} new migrations`);
    }
    if (result.skipped > 0) {
      console.log(`ℹ️  Skipped ${result.skipped} existing migrations`);
    }

    console.log('✅ Database migration system complete');
    return result;

  } catch (error: any) {
    result.success = false;
    console.error('❌ Migration system failed:', error.message);
    throw error;
  }
}

/**
 * Safe migration runner - won't crash server on failure
 * Use this for non-critical environments
 */
export async function runMigrationsSafe(): Promise<boolean> {
  try {
    const result = await runMigrations();
    return result.success;
  } catch (error: any) {
    console.error('⚠️  Migrations failed but server will continue');
    console.error('⚠️  Database operations may fail until migrations are fixed');
    console.error('⚠️  Error:', error.message);
    return false;
  }
}

/**
 * Get migration status
 */
export async function getMigrationStatus(): Promise<any[]> {
  try {
    const result = await pool.query(`
      SELECT id, ran_at
      FROM public.app_migrations
      ORDER BY ran_at DESC
      LIMIT 20
    `);
    return result.rows;
  } catch (error) {
    return [];
  }
}
