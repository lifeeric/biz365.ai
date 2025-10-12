#!/usr/bin/env node

/**
 * Check Campaign Status and Delivery
 * Checks if campaigns have been created and sent
 */

const { Pool } = require('pg');

// Database configuration
const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkCampaignStatus() {
  console.log('📧 Checking Campaign Status and Delivery...\n');

  try {
    // 1. Check all campaigns
    console.log('1️⃣ Checking All Campaigns:');
    const campaigns = await pool.query(`
      SELECT 
        id, 
        name, 
        campaign_type, 
        channel,
        status, 
        created_at,
        scheduled_at,
        sent_at,
        organization_id
      FROM app.campaigns 
      ORDER BY created_at DESC 
      LIMIT 10
    `);

    if (campaigns.rows.length === 0) {
      console.log('❌ No campaigns found in database\n');
    } else {
      console.log(`✅ Found ${campaigns.rows.length} campaigns:\n`);
      campaigns.rows.forEach((campaign, index) => {
        console.log(`Campaign ${index + 1}:`);
        console.log(`  ID: ${campaign.id}`);
        console.log(`  Name: ${campaign.name}`);
        console.log(`  Type: ${campaign.campaign_type}`);
        console.log(`  Channel: ${campaign.channel}`);
        console.log(`  Status: ${campaign.status}`);
        console.log(`  Created: ${campaign.created_at}`);
        console.log(`  Scheduled: ${campaign.scheduled_at || 'Not scheduled'}`);
        console.log(`  Sent: ${campaign.sent_at || 'Not sent yet'}`);
        console.log(`  Organization ID: ${campaign.organization_id}`);
        console.log('');
      });
    }

    // 2. Check campaign performance/delivery stats
    console.log('2️⃣ Checking Campaign Performance:');
    const performance = await pool.query(`
      SELECT 
        campaign_id,
        emails_sent,
        emails_opened,
        emails_clicked,
        sms_sent,
        sms_clicked,
        whatsapp_sent,
        whatsapp_clicked,
        total_revenue,
        updated_at
      FROM app.campaign_performance 
      ORDER BY updated_at DESC 
      LIMIT 10
    `);

    if (performance.rows.length === 0) {
      console.log('❌ No campaign performance data found\n');
    } else {
      console.log(`✅ Found ${performance.rows.length} performance records:\n`);
      performance.rows.forEach((perf, index) => {
        console.log(`Performance ${index + 1}:`);
        console.log(`  Campaign ID: ${perf.campaign_id}`);
        console.log(`  Emails Sent: ${perf.emails_sent || 0}`);
        console.log(`  Emails Opened: ${perf.emails_opened || 0}`);
        console.log(`  Emails Clicked: ${perf.emails_clicked || 0}`);
        console.log(`  SMS Sent: ${perf.sms_sent || 0}`);
        console.log(`  SMS Clicked: ${perf.sms_clicked || 0}`);
        console.log(`  WhatsApp Sent: ${perf.whatsapp_sent || 0}`);
        console.log(`  WhatsApp Clicked: ${perf.whatsapp_clicked || 0}`);
        console.log(`  Total Revenue: $${perf.total_revenue || 0}`);
        console.log(`  Updated: ${perf.updated_at}`);
        console.log('');
      });
    }

    // 3. Check campaign links (for tracking)
    console.log('3️⃣ Checking Campaign Links:');
    const links = await pool.query(`
      SELECT 
        campaign_id,
        short_code,
        destination_url,
        created_at,
        expires_at,
        clicks
      FROM app.campaign_links 
      ORDER BY created_at DESC 
      LIMIT 10
    `);

    if (links.rows.length === 0) {
      console.log('❌ No campaign links found\n');
    } else {
      console.log(`✅ Found ${links.rows.length} campaign links:\n`);
      links.rows.forEach((link, index) => {
        console.log(`Link ${index + 1}:`);
        console.log(`  Campaign ID: ${link.campaign_id}`);
        console.log(`  Short Code: ${link.short_code}`);
        console.log(`  Destination: ${link.destination_url}`);
        console.log(`  Clicks: ${link.clicks || 0}`);
        console.log(`  Created: ${link.created_at}`);
        console.log(`  Expires: ${link.expires_at || 'Never'}`);
        console.log('');
      });
    }

    // 4. Check email delivery tracking
    console.log('4️⃣ Checking Email Delivery Tracking:');
    const emailEvents = await pool.query(`
      SELECT 
        campaign_id,
        email,
        event_type,
        timestamp,
        message_id
      FROM app.email_events 
      ORDER BY timestamp DESC 
      LIMIT 10
    `);

    if (emailEvents.rows.length === 0) {
      console.log('❌ No email delivery events found\n');
    } else {
      console.log(`✅ Found ${emailEvents.rows.length} email events:\n`);
      emailEvents.rows.forEach((event, index) => {
        console.log(`Event ${index + 1}:`);
        console.log(`  Campaign ID: ${event.campaign_id || 'N/A'}`);
        console.log(`  Email: ${event.email}`);
        console.log(`  Event Type: ${event.event_type}`);
        console.log(`  Timestamp: ${event.timestamp}`);
        console.log(`  Message ID: ${event.message_id || 'N/A'}`);
        console.log('');
      });
    }

    // 5. Summary
    console.log('📊 Summary:');
    console.log(`   Total Campaigns: ${campaigns.rows.length}`);
    console.log(`   Campaigns Sent: ${campaigns.rows.filter(c => c.sent_at !== null).length}`);
    console.log(`   Campaigns Pending: ${campaigns.rows.filter(c => c.sent_at === null && c.status === 'active').length}`);
    console.log(`   Total Emails Sent: ${performance.rows.reduce((sum, p) => sum + (p.emails_sent || 0), 0)}`);
    console.log(`   Total SMS Sent: ${performance.rows.reduce((sum, p) => sum + (p.sms_sent || 0), 0)}`);
    console.log(`   Total WhatsApp Sent: ${performance.rows.reduce((sum, p) => sum + (p.whatsapp_sent || 0), 0)}`);
    console.log('');

  } catch (error) {
    console.error('❌ Error checking campaign status:', error);
  } finally {
    await pool.end();
  }
}

checkCampaignStatus();

