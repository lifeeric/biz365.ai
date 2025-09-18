const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function setupDatabase() {
  try {
    console.log('Setting up database...');
    await pool.query('SELECT 1');
    console.log('✓ Database connection successful');

    // Enable required extensions
    console.log('Enabling required extensions...');
    await pool.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await pool.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
    await pool.query('CREATE EXTENSION IF NOT EXISTS citext');
    await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await pool.query('CREATE EXTENSION IF NOT EXISTS "btree_gin"');
    await pool.query('CREATE EXTENSION IF NOT EXISTS "btree_gist"');
    console.log('✓ Extensions enabled');

    // Create app schema if it doesn't exist
    console.log('Creating app schema...');
    await pool.query('CREATE SCHEMA IF NOT EXISTS app');
    console.log('✓ app schema ready');

    // Create touch_updated_at function
    console.log('Creating touch_updated_at function...');
    await pool.query(`
      CREATE OR REPLACE FUNCTION app.touch_updated_at() 
      RETURNS TRIGGER AS $$
      BEGIN 
        NEW.updated_at = NOW(); 
        RETURN NEW; 
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log('✓ touch_updated_at function created');

    // Create oauth_errors table
    console.log('Creating oauth_errors table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.oauth_errors (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        provider text NOT NULL CHECK (provider IN ('google', 'apple')),
        error_code text NOT NULL,
        error_description text,
        error_uri text,
        state text,
        client_ip inet,
        user_agent text,
        request_params jsonb,
        response_data jsonb,
        user_id uuid,
        organization_id uuid,
        resolved boolean NOT NULL DEFAULT false,
        resolved_at timestamptz,
        resolved_by uuid,
        resolution_notes text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    console.log('✓ oauth_errors table created');

    // Create indexes
    console.log('Creating indexes...');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_oauth_errors_provider ON app.oauth_errors(provider)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_oauth_errors_error_code ON app.oauth_errors(error_code)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_oauth_errors_created_at ON app.oauth_errors(created_at DESC)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_oauth_errors_resolved ON app.oauth_errors(resolved)');
    console.log('✓ Indexes created');

    // Create trigger for updated_at
    console.log('Creating updated_at trigger...');
    await pool.query(`
      CREATE TRIGGER trg_oauth_errors_touch 
        BEFORE UPDATE ON app.oauth_errors
        FOR EACH ROW 
        EXECUTE PROCEDURE app.touch_updated_at();
    `);
    console.log('✓ Trigger created');

    // Create organizations table if it doesn't exist
    console.log('Creating organizations table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.organizations (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        name text NOT NULL,
        is_demo boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    console.log('✓ organizations table created');

    // Create users table if it doesn't exist
    console.log('Creating users table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.users (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        email citext NOT NULL,
        first_name text,
        last_name text,
        full_name text,
        avatar_url text,
        onboarding_completed boolean NOT NULL DEFAULT false,
        last_login_at timestamptz,
        login_count int NOT NULL DEFAULT 0,
        oauth_providers text[] DEFAULT '{}',
        deleted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    console.log('✓ users table created');

    // Create organization_members table if it doesn't exist
    console.log('Creating organization_members table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.organization_members (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
        role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
        status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
        invited_by uuid REFERENCES app.users(id) ON DELETE SET NULL,
        invited_at timestamptz,
        joined_at timestamptz DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(organization_id, user_id)
      );
    `);
    console.log('✓ organization_members table created');

    // Create oauth_accounts table if it doesn't exist
    console.log('Creating oauth_accounts table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.oauth_accounts (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
        provider text NOT NULL CHECK (provider IN ('google','apple')),
        provider_user_id text NOT NULL,
        email_at_provider citext,
        linked_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(provider, provider_user_id),
        UNIQUE(user_id, provider)
      );
    `);
    console.log('✓ oauth_accounts table created');

    console.log('✅ Database setup completed successfully!');
    console.log('OAuth error tracking is now ready.');

  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

setupDatabase();
