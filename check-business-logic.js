const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function checkBusinessLogic() {
  try {
    console.log('🏢 BUSINESS LOGIC ANALYSIS\n');
    console.log('=' * 60);

    // Check auto-campaigns and automation
    console.log('\n🤖 AUTO-CAMPAIGNS & AUTOMATION:');
    const autoTables = await pool.query(`
      SELECT table_name, column_count
      FROM (
        SELECT 
          t.table_name,
          COUNT(col.column_name) as column_count
        FROM information_schema.tables t
        LEFT JOIN information_schema.columns col ON col.table_name = t.table_name AND col.table_schema = 'app'
        WHERE t.table_schema = 'app' 
        AND t.table_type = 'BASE TABLE'
        AND (t.table_name LIKE '%auto%' OR t.table_name LIKE '%sequence%' OR t.table_name LIKE '%trigger%' 
             OR t.table_name LIKE '%automation%' OR t.table_name LIKE '%workflow%')
        GROUP BY t.table_name
      ) subq
      ORDER BY table_name
    `);

    if (autoTables.rows.length > 0) {
      autoTables.rows.forEach(table => {
        console.log(`   📌 ${table.table_name} (${table.column_count} columns)`);
      });
    } else {
      console.log('   ❌ No dedicated auto-campaign tables found');
    }

    // Check campaign sequences specifically
    console.log('\n🔄 CAMPAIGN SEQUENCES:');
    try {
      const sequences = await pool.query('SELECT * FROM app.campaign_sequences LIMIT 5');
      console.log(`   📊 Found ${sequences.rows.length} campaign sequences`);
      if (sequences.rows.length > 0) {
        sequences.rows.forEach(seq => {
          console.log(`   📌 ${seq.step_name} (${seq.step_type}) - Step ${seq.step_number}`);
        });
      }
    } catch (error) {
      console.log('   ❌ Could not fetch campaign sequences:', error.message);
    }

    // Check loyalty systems
    console.log('\n💎 LOYALTY SYSTEMS:');
    const loyaltyTables = await pool.query(`
      SELECT table_name, column_count
      FROM (
        SELECT 
          t.table_name,
          COUNT(col.column_name) as column_count
        FROM information_schema.tables t
        LEFT JOIN information_schema.columns col ON col.table_name = t.table_name AND col.table_schema = 'app'
        WHERE t.table_schema = 'app' 
        AND t.table_type = 'BASE TABLE'
        AND (t.table_name LIKE '%loyalty%' OR t.table_name LIKE '%reward%' OR t.table_name LIKE '%point%'
             OR t.table_name LIKE '%membership%' OR t.table_name LIKE '%tier%' OR t.table_name LIKE '%program%')
        GROUP BY t.table_name
      ) subq
      ORDER BY table_name
    `);

    if (loyaltyTables.rows.length > 0) {
      loyaltyTables.rows.forEach(table => {
        console.log(`   📌 ${table.table_name} (${table.column_count} columns)`);
      });
    } else {
      console.log('   ❌ No dedicated loyalty tables found');
    }

    // Check customer insights and analytics
    console.log('\n📊 CUSTOMER INSIGHTS & ANALYTICS:');
    const insightTables = await pool.query(`
      SELECT table_name, column_count
      FROM (
        SELECT 
          t.table_name,
          COUNT(col.column_name) as column_count
        FROM information_schema.tables t
        LEFT JOIN information_schema.columns col ON col.table_name = t.table_name AND col.table_schema = 'app'
        WHERE t.table_schema = 'app' 
        AND t.table_type = 'BASE TABLE'
        AND (t.table_name LIKE '%insight%' OR t.table_name LIKE '%analytics%' OR t.table_name LIKE '%metric%'
             OR t.table_name LIKE '%segment%' OR t.table_name LIKE '%lifecycle%' OR t.table_name LIKE '%behavior%')
        GROUP BY t.table_name
      ) subq
      ORDER BY table_name
    `);

    if (insightTables.rows.length > 0) {
      insightTables.rows.forEach(table => {
        console.log(`   📌 ${table.table_name} (${table.column_count} columns)`);
      });
    } else {
      console.log('   ❌ No dedicated insight tables found');
    }

    // Check organization-customer relationship
    console.log('\n🏢 ORGANIZATION-CUSTOMER RELATIONSHIP:');
    
    // Check customers table
    try {
      const customers = await pool.query(`
        SELECT 
          COUNT(*) as total_customers,
          COUNT(CASE WHEN organization_id IS NOT NULL THEN 1 END) as org_customers,
          COUNT(DISTINCT organization_id) as unique_organizations
        FROM app.customers
      `);
      
      const stats = customers.rows[0];
      console.log(`   👥 Total Customers: ${stats.total_customers}`);
      console.log(`   🏢 Customers with Organizations: ${stats.org_customers}`);
      console.log(`   🏢 Unique Organizations: ${stats.unique_organizations}`);
      
      // Check customer segments
      const segments = await pool.query(`
        SELECT 
          segment_name,
          COUNT(*) as customer_count,
          criteria
        FROM app.customer_segments
        GROUP BY segment_name, criteria
        ORDER BY customer_count DESC
        LIMIT 5
      `);
      
      if (segments.rows.length > 0) {
        console.log('\n   📊 Customer Segments:');
        segments.rows.forEach(seg => {
          console.log(`   📌 ${seg.segment_name}: ${seg.customer_count} customers`);
        });
      }
      
    } catch (error) {
      console.log('   ❌ Could not fetch customer data:', error.message);
    }

    // Check user-organization relationship
    console.log('\n👤 USER-ORGANIZATION RELATIONSHIP:');
    try {
      const userOrg = await pool.query(`
        SELECT 
          COUNT(*) as total_users,
          COUNT(CASE WHEN organization_id IS NOT NULL THEN 1 END) as org_users,
          COUNT(DISTINCT organization_id) as unique_orgs
        FROM app.users
      `);
      
      const userStats = userOrg.rows[0];
      console.log(`   👤 Total Users: ${userStats.total_users}`);
      console.log(`   🏢 Users with Organizations: ${userStats.org_users}`);
      console.log(`   🏢 Unique Organizations: ${userStats.unique_orgs}`);
      
    } catch (error) {
      console.log('   ❌ Could not fetch user-organization data:', error.message);
    }

    // Check customer lifecycle and metrics
    console.log('\n📈 CUSTOMER LIFECYCLE & METRICS:');
    try {
      const lifecycle = await pool.query('SELECT COUNT(*) as count FROM app.customer_lifecycle');
      const metrics = await pool.query('SELECT COUNT(*) as count FROM app.customer_metrics');
      const segments = await pool.query('SELECT COUNT(*) as count FROM app.customer_segments');
      
      console.log(`   📊 Customer Lifecycle Records: ${lifecycle.rows[0].count}`);
      console.log(`   📊 Customer Metrics Records: ${metrics.rows[0].count}`);
      console.log(`   📊 Customer Segments: ${segments.rows[0].count}`);
      
      // Check customer metrics details
      if (metrics.rows[0].count > 0) {
        const metricDetails = await pool.query(`
          SELECT metric_name, COUNT(*) as count
          FROM app.customer_metrics
          GROUP BY metric_name
          ORDER BY count DESC
          LIMIT 5
        `);
        
        console.log('\n   📊 Top Customer Metrics:');
        metricDetails.rows.forEach(metric => {
          console.log(`   📌 ${metric.metric_name}: ${metric.count} records`);
        });
      }
      
    } catch (error) {
      console.log('   ❌ Could not fetch lifecycle data:', error.message);
    }

    // Check membership programs
    console.log('\n💳 MEMBERSHIP PROGRAMS:');
    try {
      const memberships = await pool.query(`
        SELECT 
          COUNT(*) as total_plans,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_plans,
          COUNT(DISTINCT organization_id) as orgs_with_plans
        FROM app.membership_plans
      `);
      
      const membershipStats = memberships.rows[0];
      console.log(`   💎 Total Membership Plans: ${membershipStats.total_plans}`);
      console.log(`   💎 Active Plans: ${membershipStats.active_plans}`);
      console.log(`   💎 Organizations with Plans: ${membershipStats.orgs_with_plans}`);
      
      // Check membership types
      const membershipTypes = await pool.query(`
        SELECT type, COUNT(*) as count
        FROM app.membership_plans
        WHERE type IS NOT NULL
        GROUP BY type
      `);
      
      if (membershipTypes.rows.length > 0) {
        console.log('\n   💎 Membership Types:');
        membershipTypes.rows.forEach(type => {
          console.log(`   📌 ${type.type}: ${type.count} plans`);
        });
      }
      
    } catch (error) {
      console.log('   ❌ Could not fetch membership data:', error.message);
    }

    // Check reward systems
    console.log('\n🎁 REWARD SYSTEMS:');
    try {
      const rewards = await pool.query(`
        SELECT 
          COUNT(*) as total_redemptions,
          COUNT(DISTINCT customer_id) as unique_customers,
          COUNT(DISTINCT organization_id) as unique_orgs
        FROM app.membership_redemptions
      `);
      
      const rewardStats = rewards.rows[0];
      console.log(`   🎁 Total Redemptions: ${rewardStats.total_redemptions}`);
      console.log(`   🎁 Unique Customers: ${rewardStats.unique_customers}`);
      console.log(`   🎁 Organizations with Rewards: ${rewardStats.unique_orgs}`);
      
      // Check QR redemptions
      const qrRewards = await pool.query(`
        SELECT 
          COUNT(*) as total_qr_redemptions,
          COUNT(DISTINCT customer_id) as unique_customers
        FROM app.qr_redemptions
      `);
      
      console.log(`   🎁 QR Code Redemptions: ${qrRewards.rows[0].total_qr_redemptions}`);
      console.log(`   🎁 QR Unique Customers: ${qrRewards.rows[0].unique_customers}`);
      
    } catch (error) {
      console.log('   ❌ Could not fetch reward data:', error.message);
    }

    // Check organization structure
    console.log('\n🏢 ORGANIZATION STRUCTURE:');
    try {
      const orgs = await pool.query(`
        SELECT 
          COUNT(*) as total_orgs,
          COUNT(CASE WHEN is_active = true THEN 1 END) as active_orgs,
          COUNT(CASE WHEN is_demo = true THEN 1 END) as demo_orgs
        FROM app.organizations
      `);
      
      const orgStats = orgs.rows[0];
      console.log(`   🏢 Total Organizations: ${orgStats.total_orgs}`);
      console.log(`   🏢 Active Organizations: ${orgStats.active_orgs}`);
      console.log(`   🏢 Demo Organizations: ${orgStats.demo_orgs}`);
      
    } catch (error) {
      console.log('   ❌ Could not fetch organization data:', error.message);
    }

    console.log(`\n${'='.repeat(60)}`);
    console.log('✅ Business logic analysis complete!');

  } catch (error) {
    console.error('❌ Error analyzing business logic:', error.message);
  } finally {
    await pool.end();
  }
}

checkBusinessLogic();
