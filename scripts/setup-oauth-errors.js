const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function setupOAuthErrors() {
  try {
    console.log('Setting up OAuth error tracking...');
    await pool.query('SELECT 1');
    console.log('✓ Database connection successful');

    // Check if app schema exists, if not create it
    const schemaResult = await pool.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name = 'app'
    `);
    
    if (schemaResult.rows.length === 0) {
      console.log('Creating app schema...');
      await pool.query('CREATE SCHEMA app');
      console.log('✓ app schema created');
    } else {
      console.log('✓ app schema exists');
    }

    // Create oauth_errors table
    console.log('Creating oauth_errors table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.oauth_errors (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        provider text NOT NULL CHECK (provider IN ('google', 'apple')),
        error_code text NOT NULL,
        error_description text,
        error_uri text,
        state text,
        client_ip text,
        user_agent text,
        request_params jsonb,
        response_data jsonb,
        user_id text,
        organization_id text,
        resolved boolean NOT NULL DEFAULT false,
        resolved_at timestamptz,
        resolved_by text,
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

    // Create organizations table if it doesn't exist
    console.log('Creating organizations table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.organizations (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        name text NOT NULL,
        is_demo boolean NOT NULL DEFAULT false,
        oauth_settings jsonb NOT NULL DEFAULT '{}',
        allowed_oauth_providers text[] DEFAULT '{"google", "apple"}',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    console.log('✓ organizations table created');

    // Create users table if it doesn't exist
    console.log('Creating users table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.users (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        email text NOT NULL,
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
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id text NOT NULL,
        user_id text NOT NULL,
        role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
        status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
        invited_by text,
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
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id text NOT NULL,
        provider text NOT NULL CHECK (provider IN ('google','apple')),
        provider_user_id text NOT NULL,
        email_at_provider text,
        linked_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(provider, provider_user_id),
        UNIQUE(user_id, provider)
      );
    `);
    console.log('✓ oauth_accounts table created');

    console.log('✅ OAuth error tracking setup completed successfully!');
    console.log('The OAuth error system is now ready to track authentication errors.');

  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

setupOAuthErrors();
