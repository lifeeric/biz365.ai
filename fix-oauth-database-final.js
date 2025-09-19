const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function fixOAuthDatabaseFinal() {
  console.log('🔧 FIXING OAUTH DATABASE SCHEMA - FINAL VERSION\n');
  console.log('='.repeat(70));
  
  try {
    // Test database connection
    console.log('🔍 Testing database connection...');
    await pool.query('SELECT 1');
    console.log('✅ Database connection successful');
    
    // PHASE 1: Fix users table
    console.log('\n1️⃣ FIXING USERS TABLE');
    console.log('-'.repeat(50));
    
    await fixUsersTable();
    
    // PHASE 2: Fix oauth_accounts table
    console.log('\n2️⃣ FIXING OAUTH_ACCOUNTS TABLE');
    console.log('-'.repeat(50));
    
    await fixOAuthAccountsTable();
    
    // PHASE 3: Fix organizations table
    console.log('\n3️⃣ FIXING ORGANIZATIONS TABLE');
    console.log('-'.repeat(50));
    
    await fixOrganizationsTable();
    
    // PHASE 4: Fix organization_members table
    console.log('\n4️⃣ FIXING ORGANIZATION_MEMBERS TABLE');
    console.log('-'.repeat(50));
    
    await fixOrganizationMembersTable();
    
    // PHASE 5: Create indexes
    console.log('\n5️⃣ CREATING INDEXES');
    console.log('-'.repeat(50));
    
    await createIndexes();
    
    // PHASE 6: Verify schema
    console.log('\n6️⃣ VERIFYING SCHEMA');
    console.log('-'.repeat(50));
    
    await verifySchema();
    
    console.log('\n✅ OAUTH DATABASE FIX COMPLETED SUCCESSFULLY!');
    console.log('='.repeat(70));
    
  } catch (error) {
    console.error('❌ Database fix failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

async function fixUsersTable() {
  console.log('Fixing users table...');
  
  const userColumns = [
    {
      name: 'google_id',
      type: 'VARCHAR(255)',
      nullable: true
    },
    {
      name: 'apple_id',
      type: 'VARCHAR(255)',
      nullable: true
    },
    {
      name: 'email_verified_at',
      type: 'TIMESTAMP WITH TIME ZONE',
      nullable: true
    },
    {
      name: 'onboarding_completed',
      type: 'BOOLEAN',
      nullable: false,
      default: 'FALSE'
    },
    {
      name: 'deleted_at',
      type: 'TIMESTAMP WITH TIME ZONE',
      nullable: true
    },
    {
      name: 'last_login_at',
      type: 'TIMESTAMP WITH TIME ZONE',
      nullable: true
    },
    {
      name: 'login_count',
      type: 'INTEGER',
      nullable: false,
      default: '0'
    },
    {
      name: 'name',
      type: 'TEXT',
      nullable: true
    },
    {
      name: 'full_name',
      type: 'TEXT',
      nullable: true
    },
    {
      name: 'avatar_url',
      type: 'TEXT',
      nullable: true
    }
  ];
  
  for (const column of userColumns) {
    try {
      let sql = `ALTER TABLE app.users ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}`;
      if (column.default) {
        sql += ` DEFAULT ${column.default}`;
      }
      if (!column.nullable && !column.default) {
        sql += ` NOT NULL`;
      }
      
      await pool.query(sql);
      console.log(`✅ Added column: ${column.name}`);
    } catch (error) {
      console.log(`⚠️  Column ${column.name} may already exist: ${error.message}`);
    }
  }
  
  // Add unique constraints
  try {
    await pool.query('ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_google_id_key UNIQUE (google_id)');
    console.log('✅ Added unique constraint: google_id');
  } catch (error) {
    console.log(`⚠️  Unique constraint for google_id may already exist: ${error.message}`);
  }
  
  try {
    await pool.query('ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_apple_id_key UNIQUE (apple_id)');
    console.log('✅ Added unique constraint: apple_id');
  } catch (error) {
    console.log(`⚠️  Unique constraint for apple_id may already exist: ${error.message}`);
  }
}

async function fixOAuthAccountsTable() {
  console.log('Fixing oauth_accounts table...');
  
  // First, create the table if it doesn't exist
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.oauth_accounts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL,
        provider TEXT NOT NULL CHECK (provider IN ('google', 'apple')),
        provider_user_id TEXT NOT NULL,
        email_at_provider TEXT,
        name_at_provider TEXT,
        avatar_url TEXT,
        access_token TEXT,
        linked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        last_used_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(provider, provider_user_id),
        UNIQUE(user_id, provider)
      )
    `);
    console.log('✅ Created oauth_accounts table');
  } catch (error) {
    console.log(`⚠️  oauth_accounts table may already exist: ${error.message}`);
  }
  
  // Add missing columns
  const oauthColumns = [
    {
      name: 'name_at_provider',
      type: 'TEXT',
      nullable: true
    },
    {
      name: 'avatar_url',
      type: 'TEXT',
      nullable: true
    },
    {
      name: 'access_token',
      type: 'TEXT',
      nullable: true
    },
    {
      name: 'last_used_at',
      type: 'TIMESTAMP WITH TIME ZONE',
      nullable: true
    },
    {
      name: 'created_at',
      type: 'TIMESTAMP WITH TIME ZONE',
      nullable: false,
      default: 'NOW()'
    },
    {
      name: 'updated_at',
      type: 'TIMESTAMP WITH TIME ZONE',
      nullable: false,
      default: 'NOW()'
    }
  ];
  
  for (const column of oauthColumns) {
    try {
      let sql = `ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}`;
      if (column.default) {
        sql += ` DEFAULT ${column.default}`;
      }
      if (!column.nullable && !column.default) {
        sql += ` NOT NULL`;
      }
      
      await pool.query(sql);
      console.log(`✅ Added column: ${column.name}`);
    } catch (error) {
      console.log(`⚠️  Column ${column.name} may already exist: ${error.message}`);
    }
  }
}

async function fixOrganizationsTable() {
  console.log('Fixing organizations table...');
  
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.organizations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        slug TEXT UNIQUE,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      )
    `);
    console.log('✅ Created organizations table');
  } catch (error) {
    console.log(`⚠️  organizations table may already exist: ${error.message}`);
  }
  
  // Add missing columns
  const orgColumns = [
    {
      name: 'slug',
      type: 'TEXT',
      nullable: true
    },
    {
      name: 'is_demo',
      type: 'BOOLEAN',
      nullable: false,
      default: 'FALSE'
    }
  ];
  
  for (const column of orgColumns) {
    try {
      let sql = `ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}`;
      if (column.default) {
        sql += ` DEFAULT ${column.default}`;
      }
      if (!column.nullable && !column.default) {
        sql += ` NOT NULL`;
      }
      
      await pool.query(sql);
      console.log(`✅ Added column: ${column.name}`);
    } catch (error) {
      console.log(`⚠️  Column ${column.name} may already exist: ${error.message}`);
    }
  }
}

async function fixOrganizationMembersTable() {
  console.log('Fixing organization_members table...');
  
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.organization_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        user_id UUID NOT NULL,
        role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
        invited_by UUID,
        invited_at TIMESTAMP WITH TIME ZONE,
        joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        UNIQUE(organization_id, user_id)
      )
    `);
    console.log('✅ Created organization_members table');
  } catch (error) {
    console.log(`⚠️  organization_members table may already exist: ${error.message}`);
  }
}

async function createIndexes() {
  console.log('Creating indexes...');
  
  const indexes = [
    {
      name: 'idx_users_google_id',
      table: 'app.users',
      column: 'google_id'
    },
    {
      name: 'idx_users_apple_id',
      table: 'app.users',
      column: 'apple_id'
    },
    {
      name: 'idx_users_email',
      table: 'app.users',
      column: 'email'
    },
    {
      name: 'idx_users_deleted_at',
      table: 'app.users',
      column: 'deleted_at'
    },
    {
      name: 'idx_oauth_accounts_provider',
      table: 'app.oauth_accounts',
      column: 'provider'
    },
    {
      name: 'idx_oauth_accounts_user_id',
      table: 'app.oauth_accounts',
      column: 'user_id'
    },
    {
      name: 'idx_oauth_accounts_provider_user_id',
      table: 'app.oauth_accounts',
      column: 'provider_user_id'
    },
    {
      name: 'idx_organization_members_organization_id',
      table: 'app.organization_members',
      column: 'organization_id'
    },
    {
      name: 'idx_organization_members_user_id',
      table: 'app.organization_members',
      column: 'user_id'
    }
  ];
  
  for (const index of indexes) {
    try {
      await pool.query(`CREATE INDEX IF NOT EXISTS ${index.name} ON ${index.table} (${index.column})`);
      console.log(`✅ Created index: ${index.name}`);
    } catch (error) {
      console.log(`⚠️  Index ${index.name} may already exist: ${error.message}`);
    }
  }
}

async function verifySchema() {
  console.log('Verifying schema...');
  
  // Check users table
  const usersResult = await pool.query(`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'app' AND table_name = 'users'
    ORDER BY ordinal_position
  `);
  
  console.log('\nUsers table columns:');
  usersResult.rows.forEach(row => {
    console.log(`  ${row.column_name}: ${row.data_type} ${row.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'} ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`);
  });
  
  // Check oauth_accounts table
  const oauthResult = await pool.query(`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'app' AND table_name = 'oauth_accounts'
    ORDER BY ordinal_position
  `);
  
  console.log('\nOAuth accounts table columns:');
  oauthResult.rows.forEach(row => {
    console.log(`  ${row.column_name}: ${row.data_type} ${row.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'} ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`);
  });
  
  // Check organizations table
  const orgResult = await pool.query(`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'app' AND table_name = 'organizations'
    ORDER BY ordinal_position
  `);
  
  console.log('\nOrganizations table columns:');
  orgResult.rows.forEach(row => {
    console.log(`  ${row.column_name}: ${row.data_type} ${row.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'} ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`);
  });
  
  // Check organization_members table
  const orgMembersResult = await pool.query(`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'app' AND table_name = 'organization_members'
    ORDER BY ordinal_position
  `);
  
  console.log('\nOrganization members table columns:');
  orgMembersResult.rows.forEach(row => {
    console.log(`  ${row.column_name}: ${row.data_type} ${row.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'} ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`);
  });
  
  console.log('\n✅ Schema verification completed');
}

// Run the fix
fixOAuthDatabaseFinal().catch(console.error);
