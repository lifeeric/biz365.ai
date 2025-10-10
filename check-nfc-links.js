const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function checkNFCLinks() {
  try {
    console.log('🔍 CHECKING NFC LINKS AND BIZTAG STRUCTURE\n');
    console.log('='.repeat(70));

    // Check NFC Links table structure
    console.log('\n📊 NFC LINKS TABLE STRUCTURE:');
    
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_links'
      ORDER BY ordinal_position
    `);
    
    if (columns.rows.length > 0) {
      console.log('\n   Columns:');
      columns.rows.forEach(col => {
        const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
        const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
        console.log(`   📌 ${col.column_name}: ${col.data_type} ${nullable}${defaultVal}`);
      });
    } else {
      console.log('   ❌ NFC Links table not found');
    }

    // Check total NFC links
    console.log('\n\n📊 NFC LINKS COUNT:');
    
    const count = await pool.query(`
      SELECT COUNT(*) as total FROM app.nfc_links
    `);
    console.log(`   Total NFC Links: ${count.rows[0].total}`);

    // Check sample NFC links with BizCode
    console.log('\n\n📋 SAMPLE NFC LINKS:');
    
    const samples = await pool.query(`
      SELECT 
        id,
        biz_code,
        organization_id,
        link_type,
        target_url,
        is_active,
        created_at
      FROM app.nfc_links
      ORDER BY created_at DESC
      LIMIT 10
    `);

    if (samples.rows.length > 0) {
      samples.rows.forEach((link, index) => {
        console.log(`\n   ${index + 1}. NFC Link:`);
        console.log(`      ├─ ID: ${link.id}`);
        console.log(`      ├─ BizCode: ${link.biz_code || 'Not set'}`);
        console.log(`      ├─ Organization: ${link.organization_id || 'Not set'}`);
        console.log(`      ├─ Type: ${link.link_type || 'Not set'}`);
        console.log(`      ├─ URL: ${link.target_url ? link.target_url.substring(0, 50) + '...' : 'Not set'}`);
        console.log(`      ├─ Active: ${link.is_active}`);
        console.log(`      └─ Created: ${new Date(link.created_at).toLocaleDateString()}`);
      });
    } else {
      console.log('   ℹ️  No NFC links found yet');
    }

    // Check for BizCode patterns
    console.log('\n\n🔢 BIZCODE ANALYSIS:');
    
    const bizcodeStats = await pool.query(`
      SELECT 
        COUNT(*) as total_links,
        COUNT(CASE WHEN biz_code IS NOT NULL THEN 1 END) as with_bizcode,
        COUNT(CASE WHEN biz_code IS NULL THEN 1 END) as without_bizcode,
        COUNT(CASE WHEN LENGTH(biz_code) = 8 THEN 1 END) as eight_digit_codes
      FROM app.nfc_links
    `);

    const stats = bizcodeStats.rows[0];
    console.log(`   Total Links: ${stats.total_links}`);
    console.log(`   With BizCode: ${stats.with_bizcode}`);
    console.log(`   Without BizCode: ${stats.without_bizcode}`);
    console.log(`   8-Digit Codes: ${stats.eight_digit_codes}`);

    // Check BizTag configuration table
    console.log('\n\n⚙️ BIZTAG CONFIGURATION:');
    
    try {
      const biztag = await pool.query(`
        SELECT * FROM app.biztag_configurations LIMIT 5
      `);
      console.log(`   ✅ biztag_configurations table exists (${biztag.rows.length} records)`);
    } catch (error) {
      console.log(`   ❌ biztag_configurations table: ${error.message}`);
    }

    // Check Google Business connections
    console.log('\n\n🔗 GOOGLE BUSINESS PROFILE CONNECTIONS:');
    
    try {
      const gbp = await pool.query(`
        SELECT COUNT(*) as count FROM app.google_business_accounts
      `);
      console.log(`   ✅ Google Business Accounts: ${gbp.rows[0].count}`);
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
    }

    console.log('\n' + '='.repeat(70));
    console.log('✅ NFC Links and BizTag structure analyzed!\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkNFCLinks();
