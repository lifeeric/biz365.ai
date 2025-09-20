/**
 * Fix missing columns in OAuth tables
 */

const { Pool } = require('pg');

async function fixOAuthTables() {
  console.log('🔧 Fixing OAuth Tables...');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    // Fix organizations table - add missing columns
    console.log('1️⃣ Fixing organizations table...');
    
    const orgColumns = [
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS slug character varying;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS description text;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS website character varying;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS logo_url character varying;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS settings jsonb;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS billing_email character varying;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS plan_id character varying;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS subscription_status character varying;',
      'ALTER TABLE app.organizations ADD COLUMN IF NOT EXISTS trial_ends_at timestamp with time zone;'
    ];
    
    for (const sql of orgColumns) {
      try {
        await pool.query(sql);
        console.log('  ✅ Added column:', sql.split(' ')[5]);
      } catch (error) {
        if (!error.message.includes('already exists')) {
          console.log('  ⚠️  Column may already exist:', error.message);
        }
      }
    }
    
    // Fix organization_members table - add missing columns
    console.log('\n2️⃣ Fixing organization_members table...');
    
    const orgMembersColumns = [
      'ALTER TABLE app.organization_members ADD COLUMN IF NOT EXISTS permissions jsonb;',
      'ALTER TABLE app.organization_members ADD COLUMN IF NOT EXISTS invited_by uuid;',
      'ALTER TABLE app.organization_members ADD COLUMN IF NOT EXISTS invited_at timestamp with time zone;',
      'ALTER TABLE app.organization_members ADD COLUMN IF NOT EXISTS accepted_at timestamp with time zone;'
    ];
    
    for (const sql of orgMembersColumns) {
      try {
        await pool.query(sql);
        console.log('  ✅ Added column:', sql.split(' ')[5]);
      } catch (error) {
        if (!error.message.includes('already exists')) {
          console.log('  ⚠️  Column may already exist:', error.message);
        }
      }
    }
    
    // Fix oauth_accounts table - add missing columns
    console.log('\n3️⃣ Fixing oauth_accounts table...');
    
    const oauthColumns = [
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS name_at_provider character varying;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS avatar_url character varying;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS access_token text;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS refresh_token text;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS expires_at timestamp with time zone;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS last_used_at timestamp with time zone;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS created_at timestamp with time zone;',
      'ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone;'
    ];
    
    for (const sql of oauthColumns) {
      try {
        await pool.query(sql);
        console.log('  ✅ Added column:', sql.split(' ')[5]);
      } catch (error) {
        if (!error.message.includes('already exists')) {
          console.log('  ⚠️  Column may already exist:', error.message);
        }
      }
    }
    
    // Add indexes for better performance
    console.log('\n4️⃣ Adding indexes...');
    
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_oauth_accounts_user_id ON app.oauth_accounts(user_id);',
      'CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider ON app.oauth_accounts(provider);',
      'CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider_user_id ON app.oauth_accounts(provider_user_id);',
      'CREATE INDEX IF NOT EXISTS idx_organization_members_user_id ON app.organization_members(user_id);',
      'CREATE INDEX IF NOT EXISTS idx_organization_members_org_id ON app.organization_members(organization_id);',
      'CREATE INDEX IF NOT EXISTS idx_organizations_slug ON app.organizations(slug);'
    ];
    
    for (const sql of indexes) {
      try {
        await pool.query(sql);
        console.log('  ✅ Added index:', sql.split(' ')[5]);
      } catch (error) {
        if (!error.message.includes('already exists')) {
          console.log('  ⚠️  Index may already exist:', error.message);
        }
      }
    }
    
    console.log('\n✅ OAuth tables fixed successfully!');
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Fix failed:', error.message);
    await pool.end();
  }
}

fixOAuthTables().catch(console.error);
