const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Database connection - using direct connection string
const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function importNfcTags() {
  try {
    console.log('🚀 Starting NFC tags import...');
    
    // Read CSV file
    const csvPath = path.join(__dirname, '..', 'BizTag NFC Links.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf8');
    const lines = csvContent.trim().split('\n');
    
    // Skip header row
    const dataLines = lines.slice(1).filter(line => line.trim());
    
    console.log(`📊 Found ${dataLines.length} NFC tags to import`);
    
    // Prepare batch insert
    const values = [];
    const placeholders = [];
    let paramCount = 1;
    
    for (let i = 0; i < dataLines.length; i++) {
      const line = dataLines[i];
      const [bizcode, uid, targetUrl] = line.split(',');
      
      if (!bizcode || !uid || !targetUrl) {
        console.warn(`⚠️  Skipping invalid line ${i + 2}: ${line}`);
        continue;
      }
      
      // Create placeholder for this row
      const rowPlaceholders = [];
      for (let j = 0; j < 6; j++) {
        rowPlaceholders.push(`$${paramCount++}`);
      }
      placeholders.push(`(${rowPlaceholders.join(', ')})`);
      
      // Add values for this row
      values.push(
        uid.trim(),                    // uid
        bizcode.trim(),               // bizcode
        targetUrl.trim(),             // target_url
        `NFC Tag ${bizcode.trim()}`,  // title
        `NFC tag for ${bizcode.trim()}`, // description
        true                          // is_active
      );
    }
    
    console.log(`📝 Prepared ${values.length / 6} tags for insertion`);
    
    // Insert all tags in one query
    const insertQuery = `
      INSERT INTO app.nfc_tags (
        uid, 
        bizcode, 
        target_url, 
        title,
        description,
        is_active
      ) VALUES ${placeholders.join(', ')}
      ON CONFLICT (uid) DO UPDATE SET
        bizcode = EXCLUDED.bizcode,
        target_url = EXCLUDED.target_url,
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        updated_at = NOW()
      RETURNING uid, bizcode
    `;
    
    const result = await pool.query(insertQuery, values);
    
    console.log(`✅ Successfully imported ${result.rows.length} NFC tags`);
    console.log(`📋 Sample imported tags:`);
    result.rows.slice(0, 5).forEach(tag => {
      console.log(`   ${tag.bizcode} -> ${tag.uid}`);
    });
    
    // Verify import
    const countResult = await pool.query('SELECT COUNT(*) as total FROM app.nfc_tags WHERE bizcode LIKE $1', ['BZ%']);
    console.log(`🔍 Verification: ${countResult.rows[0].total} NFC tags in database`);
    
  } catch (error) {
    console.error('❌ Import failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run import
importNfcTags()
  .then(() => {
    console.log('🎉 NFC tags import completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Import failed:', error);
    process.exit(1);
  });
