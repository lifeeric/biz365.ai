const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || '89.117.75.191',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'biz365',
  user: process.env.DB_USER || 'biz365_user',
  password: process.env.DB_PASSWORD || 'asdfghjkl',
  ssl: false
});

async function populateBizTagCodes() {
  try {
    console.log('🚀 Starting BizTag codes population...');
    
    // Read the CSV file
    const csvPath = path.join(__dirname, '..', 'BizTag NFC Links.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf8');
    const lines = csvContent.trim().split('\n');
    
    // Skip header row
    const dataLines = lines.slice(1);
    
    console.log(`📊 Found ${dataLines.length} BizTag codes to import`);
    
    // Clear existing data (optional - remove if you want to keep existing data)
    console.log('🧹 Clearing existing BizTag codes...');
    // First delete from nfc_scans table to avoid foreign key constraint
    await pool.query('DELETE FROM app.nfc_scans WHERE nfc_tag_id IN (SELECT id FROM app.nfc_tags WHERE bizcode LIKE \'BZ%\')');
    // Then delete from nfc_tags table
    await pool.query('DELETE FROM app.nfc_tags WHERE bizcode LIKE \'BZ%\'');
    
    // Insert records one by one
    console.log('💾 Inserting BizTag codes into database...');
    let insertedCount = 0;
    
    for (const line of dataLines) {
      const [bizcode, uid, target_url] = line.split(',');
      if (bizcode && uid && target_url) {
        try {
          await pool.query(`
            INSERT INTO app.nfc_tags (bizcode, uid, title, description, active_target_url, is_active, click_count, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          `, [
            bizcode.trim(),
            uid.trim(),
            `BizTag ${bizcode.trim()}`,
            `NFC tag with code ${bizcode.trim()}`,
            target_url.trim(),
            true, // is_active
            0, // click_count
            new Date(), // created_at
            new Date() // updated_at
          ]);
          insertedCount++;
          
          if (insertedCount % 50 === 0) {
            console.log(`  Inserted ${insertedCount} records...`);
          }
        } catch (error) {
          console.error(`Error inserting ${bizcode}:`, error.message);
        }
      }
    }
    
    // Verify the data
    const result = await pool.query('SELECT COUNT(*) as count FROM app.nfc_tags WHERE bizcode LIKE \'BZ%\'');
    console.log(`✅ Successfully imported ${result.rows[0].count} BizTag codes`);
    
    // Show some sample data
    const sampleResult = await pool.query('SELECT bizcode, uid, active_target_url FROM app.nfc_tags WHERE bizcode LIKE \'BZ%\' LIMIT 5');
    console.log('📋 Sample data:');
    sampleResult.rows.forEach(row => {
      console.log(`  ${row.bizcode} -> ${row.active_target_url}`);
    });
    
  } catch (error) {
    console.error('❌ Error populating BizTag codes:', error);
  } finally {
    await pool.end();
  }
}

populateBizTagCodes();
