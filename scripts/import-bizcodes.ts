import fs from 'fs';
import path from 'path';
import Database from '../src/lib/database';

interface BizCode {
  BIZCODE: string;
  UID: string;
  TARGET_URL: string;
}

async function importBizCodes() {
  console.log('🚀 Importing BizCodes from CSV...');
  
  try {
    const db = Database;
    
    // Read the CSV file
    const csvPath = path.join(__dirname, '../../nfc/bizcodes-500.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf8');
    
    // Parse CSV - handle different line endings
    const lines = csvContent.trim().split(/\r?\n/);
    const headers = lines[0].split(',');
    const bizCodes: BizCode[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line) {
        const values = line.split(',');
        if (values.length >= 3) {
          bizCodes.push({
            BIZCODE: values[0].trim(),
            UID: values[1].trim(),
            TARGET_URL: values[2].trim()
          });
        }
      }
    }
    
    console.log(`📊 Found ${bizCodes.length} BizCodes to import`);
    
    // Create a test organization first (you'll need to replace this with actual org ID)
    const testOrgResult = await db.query(`
      INSERT INTO organizations (name, domain) 
      VALUES ('Biz365 Test Organization', 'biz365.ai') 
      ON CONFLICT (name) DO NOTHING
      RETURNING id
    `);
    
    let orgId;
    if (testOrgResult.rows.length > 0) {
      orgId = testOrgResult.rows[0].id;
    } else {
      // Get existing org
      const existingOrg = await db.query('SELECT id FROM organizations WHERE name = $1', ['Biz365 Test Organization']);
      orgId = existingOrg.rows[0].id;
    }
    
    console.log(`🏢 Using organization ID: ${orgId}`);
    
    // Import NFC tags in batches
    const batchSize = 100;
    let imported = 0;
    let errors = 0;
    
    for (let i = 0; i < bizCodes.length; i += batchSize) {
      const batch = bizCodes.slice(i, i + batchSize);
      
      try {
        await db.transaction(async (client: any) => {
          for (const bizCode of batch) {
            try {
              await client.query(`
                INSERT INTO nfc_tags (org_id, uid, redirect_url, title, description, is_active)
                VALUES ($1, $2, $3, $4, $5, $6)
                ON CONFLICT (uid) DO UPDATE SET
                  redirect_url = EXCLUDED.redirect_url,
                  title = EXCLUDED.title,
                  description = EXCLUDED.description,
                  updated_at = CURRENT_TIMESTAMP
              `, [
                orgId,
                bizCode.UID,
                bizCode.TARGET_URL,
                `BizCode ${bizCode.BIZCODE}`,
                `NFC tag for BizCode ${bizCode.BIZCODE}`,
                true
              ]);
              imported++;
            } catch (error) {
              console.error(`Error importing ${bizCode.UID}:`, error);
              errors++;
            }
          }
        });
        
        console.log(`✅ Processed batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(bizCodes.length/batchSize)}`);
      } catch (error) {
        console.error(`Error processing batch ${Math.floor(i/batchSize) + 1}:`, error);
        errors++;
      }
    }
    
    console.log(`🎉 Import completed!`);
    console.log(`✅ Successfully imported: ${imported} NFC tags`);
    console.log(`❌ Errors: ${errors}`);
    
    // Show some sample data
    const sampleResult = await db.query(`
      SELECT uid, redirect_url, title, created_at 
      FROM nfc_tags 
      WHERE org_id = $1 
      ORDER BY created_at DESC 
      LIMIT 5
    `, [orgId]);
    
    console.log('\n📋 Sample imported tags:');
    sampleResult.rows.forEach((tag: any) => {
      console.log(`  - ${tag.uid} → ${tag.redirect_url}`);
    });
    
  } catch (error) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  } finally {
    await Database.close();
    process.exit(0);
  }
}

// Run import if this file is executed directly
if (require.main === module) {
  importBizCodes();
}

export default importBizCodes;
