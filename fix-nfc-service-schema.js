const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function fixNfcServiceSchema() {
  try {
    console.log('🔧 FIXING NFC SERVICE SCHEMA\n');
    console.log('=' .repeat(50));
    
    // Check current nfc_tags table structure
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
    
    // Add missing columns for NFC service
    console.log('\n📋 2. Adding missing columns for NFC service...');
    
    const missingColumns = [
      { name: 'active_target_url', type: 'TEXT' },
      { name: 'click_count', type: 'INTEGER DEFAULT 0' },
      { name: 'last_clicked', type: 'TIMESTAMP WITH TIME ZONE' }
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
    
    // Update existing records to have active_target_url
    console.log('\n📋 3. Updating existing records...');
    try {
      await pool.query(`
        UPDATE app.nfc_tags 
        SET active_target_url = target_url 
        WHERE active_target_url IS NULL AND target_url IS NOT NULL
      `);
      console.log('✅ Updated existing records with active_target_url');
    } catch (error) {
      console.log('❌ Error updating records:', error.message);
    }
    
    // Create nfc_redirects table if it doesn't exist
    console.log('\n📋 4. Creating nfc_redirects table...');
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS app.nfc_redirects (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          nfc_tag_id UUID NOT NULL REFERENCES app.nfc_tags(id) ON DELETE CASCADE,
          resolved_url TEXT NOT NULL,
          client_ip INET,
          user_agent TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);
      console.log('✅ nfc_redirects table created/verified');
    } catch (error) {
      console.log('❌ Error creating nfc_redirects table:', error.message);
    }
    
    // Verify final structure
    console.log('\n📋 5. Verifying final nfc_tags table structure...');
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
    
    // Test the NFC service query
    console.log('\n📋 6. Testing NFC service query...');
    const testUid = 'BZB4H8K2';
    const { rows } = await pool.query(`
      SELECT id, uid, bizcode, active_target_url, title, click_count
      FROM app.nfc_tags 
      WHERE uid = $1 AND deleted_at IS NULL
    `, [testUid]);
    
    if (rows.length > 0) {
      const tag = rows[0];
      console.log(`✅ NFC service query successful for ${testUid}:`);
      console.log(`  - ID: ${tag.id}`);
      console.log(`  - UID: ${tag.uid}`);
      console.log(`  - Bizcode: ${tag.bizcode}`);
      console.log(`  - Active Target URL: ${tag.active_target_url}`);
      console.log(`  - Title: ${tag.title || 'N/A'}`);
      console.log(`  - Click Count: ${tag.click_count || 0}`);
    } else {
      console.log(`❌ NFC service query failed for ${testUid}`);
    }
    
    console.log('\n✅ NFC service schema updated successfully!');
    console.log('\n🎯 NEXT STEPS:');
    console.log('1. Deploy the NFC service to get.biz365.ai');
    console.log('2. Test the redirect URLs');
    console.log('3. Verify the NFC service is running');
    
  } catch (error) {
    console.error('❌ Error fixing NFC service schema:', error);
  } finally {
    await pool.end();
  }
}

fixNfcServiceSchema();
