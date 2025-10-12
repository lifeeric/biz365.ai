#!/usr/bin/env node

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkCampaignDelivery() {
  console.log('📧 CAMPAIGN DELIVERY STATUS CHECK\n');
  console.log('=' + '='.repeat(50) + '\n');

  try {
    // 1. Check if campaigns exist
    console.log('1️⃣  Checking Campaigns:');
    const campaigns = await pool.query(`
      SELECT 
        id, 
        campaign_name,
        campaign_title,
        status,
        primary_channel,
        start_date,
        end_date,
        created_at,
        published_at
      FROM app.campaigns 
      ORDER BY created_at DESC 
      LIMIT 10
    `);

    if (campaigns.rows.length === 0) {
      console.log('   ❌ NO CAMPAIGNS CREATED YET!\n');
      console.log('   💡 Campaigns need to be created in the dashboard first.\n');
    } else {
      console.log(`   ✅ Found ${campaigns.rows.length} campaigns:\n`);
      campaigns.rows.forEach((campaign, index) => {
        console.log(`   Campaign ${index + 1}:`);
        console.log(`     Name: ${campaign.campaign_name || campaign.campaign_title}`);
        console.log(`     Status: ${campaign.status}`);
        console.log(`     Channel: ${campaign.primary_channel}`);
        console.log(`     Created: ${campaign.created_at}`);
        console.log(`     Published: ${campaign.published_at || 'Not published'}`);
        console.log('');
      });
    }

    // 2. Check campaign performance tracking
    console.log('2️⃣  Checking Campaign Performance Tracking:');
    const performanceTableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'campaign_performance'
      );
    `);

    if (performanceTableExists.rows[0].exists) {
      const performance = await pool.query(`
        SELECT 
          campaign_id,
          emails_sent,
          emails_opened,
          sms_sent,
          whatsapp_sent,
          total_revenue
        FROM app.campaign_performance 
        LIMIT 10
      `);

      if (performance.rows.length === 0) {
        console.log('   ❌ No performance data found\n');
      } else {
        console.log(`   ✅ Found ${performance.rows.length} performance records:\n`);
        performance.rows.forEach((perf, index) => {
          console.log(`   Record ${index + 1}:`);
          console.log(`     Campaign ID: ${perf.campaign_id}`);
          console.log(`     Emails Sent: ${perf.emails_sent || 0}`);
          console.log(`     Emails Opened: ${perf.emails_opened || 0}`);
          console.log(`     SMS Sent: ${perf.sms_sent || 0}`);
          console.log(`     WhatsApp Sent: ${perf.whatsapp_sent || 0}`);
          console.log(`     Revenue: $${perf.total_revenue || 0}`);
          console.log('');
        });
      }
    } else {
      console.log('   ⚠️  Campaign performance table does not exist\n');
    }

    // 3. Check campaign links
    console.log('3️⃣  Checking Campaign Links:');
    const linksTableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'campaign_links'
      );
    `);

    if (linksTableExists.rows[0].exists) {
      const links = await pool.query(`
        SELECT 
          campaign_id,
          short_code,
          clicks,
          created_at
        FROM app.campaign_links 
        ORDER BY created_at DESC 
        LIMIT 10
      `);

      if (links.rows.length === 0) {
        console.log('   ❌ No campaign links found\n');
      } else {
        console.log(`   ✅ Found ${links.rows.length} campaign links:\n`);
        links.rows.forEach((link, index) => {
          console.log(`   Link ${index + 1}:`);
          console.log(`     Campaign ID: ${link.campaign_id}`);
          console.log(`     Short Code: ${link.short_code}`);
          console.log(`     Clicks: ${link.clicks || 0}`);
          console.log('');
        });
      }
    } else {
      console.log('   ⚠️  Campaign links table does not exist\n');
    }

    // 4. Check customers (recipients)
    console.log('4️⃣  Checking Customers (Campaign Recipients):');
    const customers = await pool.query(`
      SELECT COUNT(*) as total,
             COUNT(email) as with_email,
             COUNT(phone) as with_phone,
             COUNT(whatsapp_number) as with_whatsapp
      FROM app.customers
    `);

    console.log(`   Total Customers: ${customers.rows[0].total}`);
    console.log(`   With Email: ${customers.rows[0].with_email}`);
    console.log(`   With Phone: ${customers.rows[0].with_phone}`);
    console.log(`   With WhatsApp: ${customers.rows[0].with_whatsapp}\n`);

    // 5. Summary and recommendations
    console.log('📊 SUMMARY:\n');
    console.log('=' + '='.repeat(50) + '\n');

    if (campaigns.rows.length === 0) {
      console.log('⚠️  STATUS: NO CAMPAIGNS CREATED\n');
      console.log('📝 RECOMMENDATIONS:\n');
      console.log('   1. Create a campaign in the dashboard');
      console.log('   2. Select target audience (customers)');
      console.log('   3. Choose channel (Email, SMS, or WhatsApp)');
      console.log('   4. Send the campaign\n');
      console.log('🔗 Campaign Creation Flow:');
      console.log('   Dashboard → Campaigns → Create Campaign → Send\n');
    } else {
      const publishedCampaigns = campaigns.rows.filter(c => c.published_at !== null);
      console.log(`   ✅ Campaigns Created: ${campaigns.rows.length}`);
      console.log(`   ✅ Campaigns Published: ${publishedCampaigns.length}`);
      console.log(`   📧 Ready to send campaigns!\n`);
      
      if (publishedCampaigns.length === 0) {
        console.log('💡 TIP: Publish your campaigns to start sending!\n');
      }
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  } finally {
    await pool.end();
  }
}

checkCampaignDelivery();

