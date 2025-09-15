const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function fixNfcTagsTable() {
  try {
    console.log('🔧 FIXING NFC_TAGS TABLE SCHEMA\n');
    console.log('=' .repeat(50));
    
    // Check current table structure
    console.log('📋 1. Checking current nfc_tags table structure...');
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_tags'
      ORDER BY ordinal_position;
    `);
    
    console.log('Current columns:');
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Add missing columns
    console.log('\n📋 2. Adding missing columns...');
    
    const missingColumns = [
      { name: 'title', type: 'VARCHAR(255)' },
      { name: 'description', type: 'TEXT' },
      { name: 'deleted_at', type: 'TIMESTAMP WITH TIME ZONE' }
    ];
    
    for (const column of missingColumns) {
      const exists = columns.rows.some(col => col.column_name === column.name);
      
      if (!exists) {
        try {
          console.log(`Adding column: ${column.name}`);
          await pool.query(`ALTER TABLE app.nfc_tags ADD COLUMN ${column.name} ${column.type}`);
          console.log(`✅ Added ${column.name}`);
        } catch (error) {
          console.log(`❌ Error adding ${column.name}:`, error.message);
        }
      } else {
        console.log(`✅ Column ${column.name} already exists`);
      }
    }
    
    // Verify final structure
    console.log('\n📋 3. Verifying final table structure...');
    const finalColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_tags'
      ORDER BY ordinal_position;
    `);
    
    console.log('Final nfc_tags columns:');
    finalColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Test the redirect query
    console.log('\n📋 4. Testing redirect query...');
    const uid = 'BZB4H8K2';
    
    const { rows } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
    `, [uid]);
    
    console.log(`Query result for UID: ${uid}`);
    console.log(`Rows found: ${rows.length}`);
    
    if (rows.length > 0) {
      const tag = rows[0];
      console.log('✅ Tag found:');
      console.log(`  - ID: ${tag.id}`);
      console.log(`  - Target URL: ${tag.target_url}`);
      console.log(`  - Title: ${tag.title || 'N/A'}`);
      console.log(`  - Description: ${tag.description || 'N/A'}`);
    } else {
      console.log('❌ No tag found with that UID');
    }
    
    console.log('\n✅ NFC tags table schema updated successfully!');
    
  } catch (error) {
    console.error('❌ Error fixing nfc_tags table:', error);
  } finally {
    await pool.end();
  }
}

fixNfcTagsTable();
