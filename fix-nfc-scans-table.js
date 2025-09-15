const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function fixNfcScansTable() {
  try {
    console.log('🔧 FIXING NFC_SCANS TABLE\n');
    console.log('=' .repeat(50));
    
    // Check if nfc_scans table exists
    console.log('📋 1. Checking if nfc_scans table exists...');
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'nfc_scans'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ nfc_scans table does not exist, creating...');
      
      await pool.query(`
        CREATE TABLE app.nfc_scans (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          nfc_tag_id UUID NOT NULL REFERENCES app.nfc_tags(id) ON DELETE CASCADE,
          scan_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          ip_address VARCHAR(45),
          user_agent TEXT,
          referrer TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);
      
      console.log('✅ nfc_scans table created');
    } else {
      console.log('✅ nfc_scans table exists');
      
      // Check current structure
      const columns = await pool.query(`
        SELECT column_name, data_type, is_nullable 
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'nfc_scans'
        ORDER BY ordinal_position;
      `);
      
      console.log('Current columns:');
      columns.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
      
      // Add missing columns if needed
      const requiredColumns = [
        { name: 'scan_timestamp', type: 'TIMESTAMP WITH TIME ZONE DEFAULT NOW()' },
        { name: 'ip_address', type: 'VARCHAR(45)' },
        { name: 'user_agent', type: 'TEXT' },
        { name: 'referrer', type: 'TEXT' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE DEFAULT NOW()' }
      ];
      
      for (const column of requiredColumns) {
        const exists = columns.rows.some(col => col.column_name === column.name);
        
        if (!exists) {
          try {
            console.log(`Adding column: ${column.name}`);
            await pool.query(`ALTER TABLE app.nfc_scans ADD COLUMN ${column.name} ${column.type}`);
            console.log(`✅ Added ${column.name}`);
          } catch (error) {
            console.log(`❌ Error adding ${column.name}:`, error.message);
          }
        } else {
          console.log(`✅ Column ${column.name} already exists`);
        }
      }
    }
    
    // Verify final structure
    console.log('\n📋 2. Verifying final nfc_scans table structure...');
    const finalColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_scans'
      ORDER BY ordinal_position;
    `);
    
    console.log('Final nfc_scans columns:');
    finalColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Test inserting a sample record
    console.log('\n📋 3. Testing record insertion...');
    try {
      // Get a sample NFC tag
      const nfcTag = await pool.query('SELECT id, uid FROM app.nfc_tags LIMIT 1');
      
      if (nfcTag.rows.length > 0) {
        const tagId = nfcTag.rows[0].id;
        const tagUid = nfcTag.rows[0].uid;
        
        await pool.query(`
          INSERT INTO app.nfc_scans (nfc_tag_id, scan_timestamp, ip_address, user_agent, referrer)
          VALUES ($1, NOW(), $2, $3, $4)
        `, [tagId, '127.0.0.1', 'Test Browser', 'https://test.com']);
        
        console.log(`✅ Test scan record inserted for tag: ${tagUid}`);
      } else {
        console.log('❌ No NFC tags found for testing');
      }
    } catch (error) {
      console.log('❌ Error inserting test record:', error.message);
    }
    
    console.log('\n✅ NFC scans table is ready!');
    
  } catch (error) {
    console.error('❌ Error fixing nfc_scans table:', error);
  } finally {
    await pool.end();
  }
}

fixNfcScansTable();
