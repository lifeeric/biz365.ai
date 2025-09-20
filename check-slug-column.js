/**
 * Check if slug column exists in organizations table
 */

const { Pool } = require('pg');

async function checkSlugColumn() {
  console.log('🔍 Checking slug column in organizations table...');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    // Check current organizations table schema
    const orgSchema = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'organizations'
      ORDER BY ordinal_position;
    `);
    
    console.log('📋 Current organizations table schema:');
    orgSchema.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
    });
    
    // Check if slug column exists
    const hasSlug = orgSchema.rows.some(col => col.column_name === 'slug');
    console.log('\nSlug column exists:', hasSlug);
    
    if (!hasSlug) {
      console.log('\n⚠️  Slug column is missing! This will cause OAuth errors.');
      console.log('The OAuth callback tries to insert into slug column but it does not exist.');
    } else {
      console.log('\n✅ Slug column exists - OAuth should work');
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
    await pool.end();
  }
}

checkSlugColumn().catch(console.error);
