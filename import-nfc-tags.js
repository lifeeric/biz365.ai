const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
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
        targetUrl.trim(),             // source_target_url
        targetUrl.trim(),             // active_target_url (same as source initially)
        true,                         // printed
        'B-Stack-500'                 // batch
      );
    }
    
    console.log(`📝 Prepared ${values.length / 6} tags for insertion`);
    
    // Insert all tags in one query
    const insertQuery = `
      INSERT INTO app.nfc_tags (
        uid, 
        bizcode, 
        source_target_url, 
        active_target_url, 
        printed, 
        batch
      ) VALUES ${placeholders.join(', ')}
      ON CONFLICT (uid) DO UPDATE SET
        bizcode = EXCLUDED.bizcode,
        source_target_url = EXCLUDED.source_target_url,
        active_target_url = EXCLUDED.active_target_url,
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
    const countResult = await pool.query('SELECT COUNT(*) as total FROM app.nfc_tags WHERE batch = $1', ['B-Stack-500']);
    console.log(`🔍 Verification: ${countResult.rows[0].total} tags in database with batch 'B-Stack-500'`);
    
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
