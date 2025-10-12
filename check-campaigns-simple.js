#!/usr/bin/env node

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkCampaigns() {
  console.log('📧 Checking Campaign System...\n');

  try {
    // 1. Check campaigns table structure
    console.log('1️⃣ Campaigns Table Structure:');
    const structure = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'campaigns'
      ORDER BY ordinal_position
    `);

    if (structure.rows.length === 0) {
      console.log('❌ Campaigns table does not exist!\n');
    } else {
      console.log('✅ Campaigns table columns:');
      structure.rows.forEach(col => {
        console.log(`   - ${col.column_name} (${col.data_type})`);
      });
      console.log('');
    }

    // 2. Check all campaigns with actual columns
    console.log('2️⃣ All Campaigns:');
    const campaigns = await pool.query(`
      SELECT * FROM app.campaigns 
      ORDER BY created_at DESC 
      LIMIT 10
    `);

    if (campaigns.rows.length === 0) {
      console.log('❌ No campaigns found\n');
    } else {
      console.log(`✅ Found ${campaigns.rows.length} campaigns:\n`);
      campaigns.rows.forEach((campaign, index) => {
        console.log(`Campaign ${index + 1}:`);
        Object.keys(campaign).forEach(key => {
          console.log(`  ${key}: ${campaign[key]}`);
        });
        console.log('');
      });
    }

    // 3. Check campaign_performance table
    console.log('3️⃣ Campaign Performance:');
    const performance = await pool.query(`
      SELECT * FROM app.campaign_performance 
      ORDER BY updated_at DESC 
      LIMIT 5
    `);

    if (performance.rows.length === 0) {
      console.log('❌ No performance records found\n');
    } else {
      console.log(`✅ Found ${performance.rows.length} performance records:\n`);
      performance.rows.forEach((perf, index) => {
        console.log(`Performance ${index + 1}:`);
        Object.keys(perf).forEach(key => {
          if (perf[key] !== null && perf[key] !== 0) {
            console.log(`  ${key}: ${perf[key]}`);
          }
        });
        console.log('');
      });
    }

    // 4. Check campaign_templates table
    console.log('4️⃣ Campaign Templates:');
    const templates = await pool.query(`
      SELECT id, title, category, channel 
      FROM app.campaign_templates 
      LIMIT 5
    `);

    if (templates.rows.length === 0) {
      console.log('❌ No templates found\n');
    } else {
      console.log(`✅ Found ${templates.rows.length} templates:\n`);
      templates.rows.forEach((template, index) => {
        console.log(`  ${index + 1}. ${template.title} (${template.category}) - Channel: ${template.channel}`);
      });
      console.log('');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkCampaigns();

