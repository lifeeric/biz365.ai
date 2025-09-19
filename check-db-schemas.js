const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgres://postgres:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkDatabaseSchemas() {
  try {
    console.log('🔍 Checking database schemas...');
    
    // Check users table structure
    console.log('\n📋 USERS TABLE STRUCTURE:');
    const userColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    userColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check organizations table structure
    console.log('\n📋 ORGANIZATIONS TABLE STRUCTURE:');
    const orgColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'organizations'
      ORDER BY ordinal_position
    `);
    
    orgColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check nfc_tags table structure
    console.log('\n📋 NFC_TAGS TABLE STRUCTURE:');
    const nfcColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'nfc_tags'
      ORDER BY ordinal_position
    `);
    
    nfcColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check actual data in users table
    console.log('\n📊 USERS TABLE DATA:');
    const users = await pool.query(`
      SELECT id, email, first_name, last_name, organization_id, created_at
      FROM app.users
      ORDER BY created_at DESC
      LIMIT 10
    `);
    
    console.log(`Found ${users.rows.length} users:`);
    users.rows.forEach(user => {
      console.log(`  - ID: ${user.id} | Email: ${user.email} | Name: ${user.first_name} ${user.last_name} | Org: ${user.organization_id}`);
    });
    
    // Check organizations data
    console.log('\n📊 ORGANIZATIONS TABLE DATA:');
    const orgs = await pool.query(`
      SELECT id, name, slug, created_at
      FROM app.organizations
      ORDER BY created_at DESC
    `);
    
    console.log(`Found ${orgs.rows.length} organizations:`);
    orgs.rows.forEach(org => {
      console.log(`  - ID: ${org.id} | Name: ${org.name} | Slug: ${org.slug}`);
    });
    
    // Check nfc_tags data
    console.log('\n📊 NFC_TAGS TABLE DATA (first 5):');
    const nfcTags = await pool.query(`
      SELECT id, uid, bizcode, title, organization_id, created_at
      FROM app.nfc_tags
      ORDER BY created_at DESC
      LIMIT 5
    `);
    
    console.log(`Found ${nfcTags.rows.length} NFC tags:`);
    nfcTags.rows.forEach(tag => {
      console.log(`  - ID: ${tag.id} | BizCode: ${tag.bizcode} | Title: ${tag.title} | Org: ${tag.organization_id}`);
    });
    
    // Check foreign key constraints
    console.log('\n🔗 FOREIGN KEY CONSTRAINTS:');
    const constraints = await pool.query(`
      SELECT 
        tc.constraint_name,
        tc.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'app'
        AND (tc.table_name = 'users' OR tc.table_name = 'nfc_tags')
      ORDER BY tc.table_name, kcu.column_name
    `);
    
    constraints.rows.forEach(constraint => {
      console.log(`  - ${constraint.table_name}.${constraint.column_name} -> ${constraint.foreign_table_name}.${constraint.foreign_column_name}`);
    });
    
  } catch (error) {
    console.error('❌ Error checking schemas:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabaseSchemas();
