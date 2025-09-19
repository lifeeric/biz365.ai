const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgres://postgres:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function fixOrganizationConstraint() {
  try {
    console.log('🔧 Fixing organization foreign key constraint...');
    
    // First, check the current constraint
    const constraintCheck = await pool.query(`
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
        AND tc.table_name = 'nfc_tags'
        AND kcu.column_name = 'organization_id'
    `);
    
    console.log('📊 Current constraint:', constraintCheck.rows[0]);
    
    // Check if there are any nfc_tags with invalid organization_id
    const invalidTags = await pool.query(`
      SELECT id, bizcode, organization_id
      FROM app.nfc_tags 
      WHERE organization_id IS NOT NULL 
        AND organization_id NOT IN (SELECT id FROM app.organizations)
    `);
    
    console.log('❌ Invalid organization_id references:', invalidTags.rows.length);
    invalidTags.rows.forEach(tag => {
      console.log(`  - ${tag.bizcode}: ${tag.organization_id}`);
    });
    
    // Get the default organization ID
    const defaultOrg = await pool.query(`
      SELECT id FROM app.organizations 
      WHERE name = 'Biz365 Demo' 
      LIMIT 1
    `);
    
    if (defaultOrg.rows.length === 0) {
      console.log('❌ No default organization found');
      return;
    }
    
    const defaultOrgId = defaultOrg.rows[0].id;
    console.log('✅ Default organization ID:', defaultOrgId);
    
    // Fix invalid organization_id references
    if (invalidTags.rows.length > 0) {
      console.log('🔧 Fixing invalid organization_id references...');
      
      for (const tag of invalidTags.rows) {
        await pool.query(`
          UPDATE app.nfc_tags 
          SET organization_id = $1, updated_at = NOW()
          WHERE id = $2
        `, [defaultOrgId, tag.id]);
        
        console.log(`  ✅ Fixed ${tag.bizcode}`);
      }
    }
    
    // Set organization_id to default for tags that have NULL
    const nullOrgTags = await pool.query(`
      SELECT id, bizcode FROM app.nfc_tags 
      WHERE organization_id IS NULL
    `);
    
    if (nullOrgTags.rows.length > 0) {
      console.log('🔧 Setting NULL organization_id to default...');
      
      await pool.query(`
        UPDATE app.nfc_tags 
        SET organization_id = $1, updated_at = NOW()
        WHERE organization_id IS NULL
      `, [defaultOrgId]);
      
      console.log(`  ✅ Fixed ${nullOrgTags.rows.length} tags with NULL organization_id`);
    }
    
    // Verify the fix
    const remainingInvalid = await pool.query(`
      SELECT COUNT(*) as count
      FROM app.nfc_tags 
      WHERE organization_id IS NOT NULL 
        AND organization_id NOT IN (SELECT id FROM app.organizations)
    `);
    
    console.log('✅ Remaining invalid references:', remainingInvalid.rows[0].count);
    
    // Check BZ6DHL7C specifically
    const bizTag = await pool.query(`
      SELECT id, bizcode, organization_id, title, active_target_url
      FROM app.nfc_tags 
      WHERE bizcode = 'BZ6DHL7C'
    `);
    
    if (bizTag.rows.length > 0) {
      console.log('✅ BZ6DHL7C status:', bizTag.rows[0]);
    } else {
      console.log('❌ BZ6DHL7C not found');
    }
    
  } catch (error) {
    console.error('❌ Error fixing constraint:', error.message);
  } finally {
    await pool.end();
  }
}

fixOrganizationConstraint();
