const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function checkCampaigns() {
  try {
    console.log('🎯 CAMPAIGN SYSTEM ANALYSIS\n');
    console.log('=' * 50);

    // Get all campaign-related tables
    const campaignTables = await pool.query(`
      SELECT 
        t.table_name,
        t.table_type,
        obj_description(c.oid) as table_comment,
        COUNT(col.column_name) as column_count
      FROM information_schema.tables t
      LEFT JOIN pg_class c ON c.relname = t.table_name
      LEFT JOIN information_schema.columns col ON col.table_name = t.table_name AND col.table_schema = 'app'
      WHERE t.table_schema = 'app' 
      AND t.table_type = 'BASE TABLE'
      AND (t.table_name LIKE '%campaign%' OR t.table_name LIKE '%nfc%' OR t.table_name LIKE '%qr%')
      GROUP BY t.table_name, t.table_type, c.oid
      ORDER BY t.table_name
    `);

    console.log(`\n📋 CAMPAIGN-RELATED TABLES: ${campaignTables.rows.length}\n`);

    for (const table of campaignTables.rows) {
      console.log(`\n🎯 TABLE: ${table.table_name.toUpperCase()}`);
      console.log(`   Columns: ${table.column_count}`);
      if (table.table_comment) {
        console.log(`   Comment: ${table.table_comment}`);
      }
      console.log(`   ${'─'.repeat(40)}`);

      // Get detailed column info
      const columnsResult = await pool.query(`
        SELECT 
          column_name,
          data_type,
          is_nullable,
          column_default,
          character_maximum_length
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = $1
        ORDER BY ordinal_position
      `, [table.table_name]);

      columnsResult.rows.forEach(col => {
        let type = col.data_type;
        if (col.character_maximum_length) {
          type += `(${col.character_maximum_length})`;
        }
        
        const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
        const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
        
        console.log(`   📌 ${col.column_name}: ${type} ${nullable}${defaultVal}`);
      });

      // Get row count
      try {
        const countResult = await pool.query(`SELECT COUNT(*) as count FROM app.${table.table_name}`);
        console.log(`   📈 ROWS: ${countResult.rows[0].count}`);
      } catch (error) {
        console.log(`   📈 ROWS: Unable to count`);
      }
    }

    // Check campaigns data specifically
    console.log(`\n\n🔍 CAMPAIGNS DATA ANALYSIS:`);
    
    try {
      const campaignsData = await pool.query(`
        SELECT 
          COUNT(*) as total_campaigns,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_campaigns,
          COUNT(CASE WHEN campaign_type = 'email' THEN 1 END) as email_campaigns,
          COUNT(CASE WHEN campaign_type = 'sms' THEN 1 END) as sms_campaigns,
          COUNT(CASE WHEN campaign_type = 'whatsapp' THEN 1 END) as whatsapp_campaigns
        FROM app.campaigns
      `);
      
      console.log('📊 Campaign Statistics:');
      const stats = campaignsData.rows[0];
      console.log(`   Total Campaigns: ${stats.total_campaigns}`);
      console.log(`   Active Campaigns: ${stats.active_campaigns}`);
      console.log(`   Email Campaigns: ${stats.email_campaigns}`);
      console.log(`   SMS Campaigns: ${stats.sms_campaigns}`);
      console.log(`   WhatsApp Campaigns: ${stats.whatsapp_campaigns}`);
      
    } catch (error) {
      console.log('❌ Could not fetch campaign statistics:', error.message);
    }

    // Check NFC data
    try {
      const nfcData = await pool.query(`
        SELECT 
          COUNT(*) as total_nfc_tags,
          COUNT(CASE WHEN is_active = true THEN 1 END) as active_nfc_tags
        FROM app.nfc_tags
      `);
      
      console.log('\n📱 NFC Statistics:');
      const nfcStats = nfcData.rows[0];
      console.log(`   Total NFC Tags: ${nfcStats.total_nfc_tags}`);
      console.log(`   Active NFC Tags: ${nfcStats.active_nfc_tags}`);
      
    } catch (error) {
      console.log('❌ Could not fetch NFC statistics:', error.message);
    }

    // Check QR data
    try {
      const qrData = await pool.query(`
        SELECT 
          COUNT(*) as total_qr_codes,
          COUNT(CASE WHEN is_active = true THEN 1 END) as active_qr_codes,
          SUM(scan_count) as total_scans
        FROM app.qr_codes
      `);
      
      console.log('\n📱 QR Code Statistics:');
      const qrStats = qrData.rows[0];
      console.log(`   Total QR Codes: ${qrStats.total_qr_codes}`);
      console.log(`   Active QR Codes: ${qrStats.active_qr_codes}`);
      console.log(`   Total Scans: ${qrStats.total_scans || 0}`);
      
    } catch (error) {
      console.log('❌ Could not fetch QR statistics:', error.message);
    }

    // Check campaign templates
    try {
      const templateData = await pool.query(`
        SELECT 
          template_type,
          COUNT(*) as count
        FROM app.campaign_templates
        GROUP BY template_type
        ORDER BY count DESC
      `);
      
      console.log('\n📧 Campaign Templates:');
      templateData.rows.forEach(row => {
        console.log(`   ${row.template_type}: ${row.count} templates`);
      });
      
    } catch (error) {
      console.log('❌ Could not fetch template statistics:', error.message);
    }

    // Check campaign events/analytics
    try {
      const eventData = await pool.query(`
        SELECT 
          event_type,
          COUNT(*) as count
        FROM app.campaign_events
        GROUP BY event_type
        ORDER BY count DESC
        LIMIT 10
      `);
      
      console.log('\n📊 Campaign Events (Top 10):');
      eventData.rows.forEach(row => {
        console.log(`   ${row.event_type}: ${row.count} events`);
      });
      
    } catch (error) {
      console.log('❌ Could not fetch campaign events:', error.message);
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log('✅ Campaign system analysis complete!');

  } catch (error) {
    console.error('❌ Error analyzing campaigns:', error.message);
  } finally {
    await pool.end();
  }
}

checkCampaigns();
