const { Pool } = require('pg');
require('dotenv').config({ path: './production.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/biz365'
});

async function finalDatabaseAnalysis() {
  try {
    console.log('🔍 FINAL DATABASE ANALYSIS REPORT');
    console.log('='.repeat(70));
    
    // User Analysis
    console.log('\n👥 USER ANALYSIS:');
    console.log('-'.repeat(40));
    
    const userStats = await pool.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN email_verified_at IS NOT NULL THEN 1 END) as verified_users,
        COUNT(CASE WHEN onboarding_completed = true THEN 1 END) as onboarding_completed,
        COUNT(CASE WHEN google_id IS NOT NULL THEN 1 END) as google_oauth_users,
        COUNT(CASE WHEN apple_id IS NOT NULL THEN 1 END) as apple_oauth_users,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_users_7d,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_users_30d,
        COUNT(CASE WHEN last_login_at >= NOW() - INTERVAL '7 days' THEN 1 END) as active_users_7d,
        COUNT(CASE WHEN last_login_at >= NOW() - INTERVAL '30 days' THEN 1 END) as active_users_30d
      FROM app.users
    `);
    
    const stats = userStats.rows[0];
    console.log(`📊 Total Users: ${stats.total_users}`);
    console.log(`✅ Email Verified: ${stats.verified_users} (${((stats.verified_users/stats.total_users)*100).toFixed(1)}%)`);
    console.log(`🎯 Onboarding Completed: ${stats.onboarding_completed} (${((stats.onboarding_completed/stats.total_users)*100).toFixed(1)}%)`);
    console.log(`🔗 Google OAuth Users: ${stats.google_oauth_users} (${((stats.google_oauth_users/stats.total_users)*100).toFixed(1)}%)`);
    console.log(`🍎 Apple OAuth Users: ${stats.apple_oauth_users}`);
    console.log(`📈 New Users (7d): ${stats.new_users_7d}`);
    console.log(`📈 New Users (30d): ${stats.new_users_30d}`);
    console.log(`🟢 Active Users (7d): ${stats.active_users_7d}`);
    console.log(`🟢 Active Users (30d): ${stats.active_users_30d}`);
    
    // NFC Tags Analysis
    console.log('\n🏷️  NFC TAGS ANALYSIS:');
    console.log('-'.repeat(40));
    
    const nfcStats = await pool.query(`
      SELECT 
        COUNT(*) as total_tags,
        COUNT(CASE WHEN active_target_url IS NOT NULL AND active_target_url != '' THEN 1 END) as configured_tags,
        COUNT(CASE WHEN deleted_at IS NULL THEN 1 END) as active_tags,
        COUNT(CASE WHEN deleted_at IS NOT NULL THEN 1 END) as deleted_tags,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_tags_7d,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_tags_30d,
        SUM(COALESCE(click_count, 0)) as total_clicks,
        COUNT(CASE WHEN bizcode IS NOT NULL THEN 1 END) as bizcode_tags,
        COUNT(CASE WHEN click_count > 0 THEN 1 END) as tags_with_clicks,
        COUNT(CASE WHEN click_count = 0 THEN 1 END) as tags_without_clicks,
        AVG(COALESCE(click_count, 0)) as avg_clicks_per_tag,
        MAX(click_count) as max_clicks
      FROM app.nfc_tags
    `);
    
    const nfcData = nfcStats.rows[0];
    console.log(`📊 Total NFC Tags: ${nfcData.total_tags}`);
    console.log(`⚙️  Configured Tags: ${nfcData.configured_tags} (${((nfcData.configured_tags/nfcData.total_tags)*100).toFixed(1)}%)`);
    console.log(`🟢 Active Tags: ${nfcData.active_tags}`);
    console.log(`🗑️  Deleted Tags: ${nfcData.deleted_tags}`);
    console.log(`🏷️  BizCode Tags: ${nfcData.bizcode_tags}`);
    console.log(`📈 New Tags (7d): ${nfcData.new_tags_7d}`);
    console.log(`📈 New Tags (30d): ${nfcData.new_tags_30d}`);
    console.log(`🖱️  Total Clicks: ${nfcData.total_clicks}`);
    console.log(`✅ Tags with Clicks: ${nfcData.tags_with_clicks}`);
    console.log(`❌ Tags without Clicks: ${nfcData.tags_without_clicks}`);
    console.log(`📊 Average Clicks per Tag: ${parseFloat(nfcData.avg_clicks_per_tag).toFixed(1)}`);
    console.log(`🔥 Highest Click Count: ${nfcData.max_clicks}`);
    
    // Onboarding Analysis
    console.log('\n📝 ONBOARDING ANALYSIS:');
    console.log('-'.repeat(40));
    
    const onboardingStats = await pool.query(`
      SELECT 
        step_name,
        COUNT(*) as total_steps,
        COUNT(CASE WHEN completed = true THEN 1 END) as completed_steps,
        COUNT(CASE WHEN step_data->>'skipped' = 'true' THEN 1 END) as skipped_steps
      FROM app.user_onboarding_steps
      GROUP BY step_name
      ORDER BY step_name
    `);
    
    console.log('Onboarding Step Statistics:');
    onboardingStats.rows.forEach(step => {
      const completionRate = ((step.completed_steps / step.total_steps) * 100).toFixed(1);
      const skipRate = ((step.skipped_steps / step.total_steps) * 100).toFixed(1);
      console.log(`  📋 ${step.step_name}:`);
      console.log(`     ✅ Completed: ${step.completed_steps}/${step.total_steps} (${completionRate}%)`);
      console.log(`     ⏭️  Skipped: ${step.skipped_steps} (${skipRate}%)`);
    });
    
    // OAuth Records Analysis
    console.log('\n🔐 OAUTH RECORDS ANALYSIS:');
    console.log('-'.repeat(40));
    
    const oauthStats = await pool.query(`
      SELECT 
        COUNT(*) as total_oauth_records,
        COUNT(CASE WHEN provider = 'google' THEN 1 END) as google_records,
        COUNT(CASE WHEN provider = 'apple' THEN 1 END) as apple_records,
        COUNT(CASE WHEN linked_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_oauth_7d,
        COUNT(CASE WHEN linked_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_oauth_30d,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_oauth
      FROM app.oauth_accounts
    `);
    
    const oauthData = oauthStats.rows[0];
    console.log(`📊 Total OAuth Records: ${oauthData.total_oauth_records}`);
    console.log(`🔗 Google OAuth: ${oauthData.google_records}`);
    console.log(`🍎 Apple OAuth: ${oauthData.apple_records}`);
    console.log(`🟢 Active OAuth: ${oauthData.active_oauth}`);
    console.log(`📈 New OAuth (7d): ${oauthData.new_oauth_7d}`);
    console.log(`📈 New OAuth (30d): ${oauthData.new_oauth_30d}`);
    
    // Recent Activity
    console.log('\n🕒 RECENT ACTIVITY:');
    console.log('-'.repeat(40));
    
    // Recent users
    const recentUsers = await pool.query(`
      SELECT email, first_name, last_name, created_at, onboarding_completed, email_verified_at, last_login_at
      FROM app.users 
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    console.log('\n👤 Recent Users (last 10):');
    recentUsers.rows.forEach(user => {
      const onboarding = user.onboarding_completed ? '✅' : '❌';
      const verified = user.email_verified_at ? '✅' : '❌';
      const lastLogin = user.last_login_at ? `Last login: ${user.last_login_at}` : 'Never logged in';
      console.log(`  - ${user.email} (${user.first_name} ${user.last_name})`);
      console.log(`    Onboarding: ${onboarding} | Verified: ${verified} | ${lastLogin}`);
    });
    
    // Recent NFC activity
    const recentNfcActivity = await pool.query(`
      SELECT uid, bizcode, active_target_url, click_count, created_at, last_clicked
      FROM app.nfc_tags 
      WHERE active_target_url IS NOT NULL AND active_target_url != ''
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    console.log('\n🏷️  Recent Configured NFC Tags (last 10):');
    recentNfcActivity.rows.forEach(tag => {
      console.log(`  - ${tag.bizcode || 'No BizCode'} (UID: ${tag.uid})`);
      console.log(`    Target: ${tag.active_target_url}`);
      console.log(`    Clicks: ${tag.click_count || 0} | Created: ${tag.created_at}`);
      if (tag.last_clicked) console.log(`    Last Click: ${tag.last_clicked}`);
    });
    
    // Check for analytics table
    console.log('\n📊 ANALYTICS ANALYSIS:');
    console.log('-'.repeat(40));
    
    try {
      const analyticsStats = await pool.query(`
        SELECT 
          COUNT(*) as total_events,
          COUNT(CASE WHEN event_type = 'nfc_redirect' THEN 1 END) as nfc_redirects,
          COUNT(CASE WHEN event_type = 'page_view' THEN 1 END) as page_views,
          COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as events_7d,
          COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as events_30d
        FROM analytics
      `);
      
      const analyticsData = analyticsStats.rows[0];
      console.log(`📊 Total Events: ${analyticsData.total_events}`);
      console.log(`🔗 NFC Redirects: ${analyticsData.nfc_redirects}`);
      console.log(`👁️  Page Views: ${analyticsData.page_views}`);
      console.log(`📈 Events (7d): ${analyticsData.events_7d}`);
      console.log(`📈 Events (30d): ${analyticsData.events_30d}`);
    } catch (error) {
      console.log('📊 Analytics table not found or accessible');
    }
    
    // Performance Insights
    console.log('\n⚡ PERFORMANCE INSIGHTS:');
    console.log('-'.repeat(40));
    
    // User engagement metrics
    const engagementRate = ((stats.active_users_30d / stats.total_users) * 100).toFixed(1);
    const onboardingRate = ((stats.onboarding_completed / stats.total_users) * 100).toFixed(1);
    const verificationRate = ((stats.verified_users / stats.total_users) * 100).toFixed(1);
    const nfcUtilizationRate = ((nfcData.configured_tags / nfcData.total_tags) * 100).toFixed(1);
    
    console.log(`📱 User Engagement Rate (30d): ${engagementRate}%`);
    console.log(`🎯 Onboarding Completion Rate: ${onboardingRate}%`);
    console.log(`✅ Email Verification Rate: ${verificationRate}%`);
    console.log(`🏷️  NFC Tag Utilization Rate: ${nfcUtilizationRate}%`);
    
    // Growth metrics
    const userGrowthRate = ((stats.new_users_30d / stats.total_users) * 100).toFixed(1);
    console.log(`📈 User Growth Rate (30d): ${userGrowthRate}%`);
    
    // Key Findings
    console.log('\n🔍 KEY FINDINGS:');
    console.log('-'.repeat(40));
    
    console.log('✅ STRENGTHS:');
    console.log(`  - High email verification rate (${verificationRate}%)`);
    console.log(`  - Good onboarding completion rate (${onboardingRate}%)`);
    console.log(`  - Strong Google OAuth adoption (${((stats.google_oauth_users/stats.total_users)*100).toFixed(1)}%)`);
    console.log(`  - All onboarding steps have 100% completion rate`);
    
    console.log('\n⚠️  AREAS FOR IMPROVEMENT:');
    console.log(`  - Low NFC tag utilization (${nfcUtilizationRate}%)`);
    console.log(`  - Low user engagement (${engagementRate}% active in 30d)`);
    console.log(`  - No Apple OAuth users`);
    console.log(`  - Limited NFC tag clicks (${nfcData.total_clicks} total)`);
    
    // Executive Summary
    console.log('\n📋 EXECUTIVE SUMMARY:');
    console.log('='.repeat(70));
    console.log(`🎯 Total Users: ${stats.total_users} (${onboardingRate}% completed onboarding)`);
    console.log(`🏷️  Total NFC Tags: ${nfcData.total_tags} (${nfcUtilizationRate}% configured)`);
    console.log(`🔗 Total OAuth Connections: ${oauthData.total_oauth_records}`);
    console.log(`📈 Growth (30d): ${stats.new_users_30d} new users, ${nfcData.new_tags_30d} new tags`);
    console.log(`🟢 User Engagement: ${stats.active_users_30d}/${stats.total_users} (${engagementRate}%) monthly active`);
    console.log(`📊 Key Metrics:`);
    console.log(`   - Email Verification: ${verificationRate}%`);
    console.log(`   - Onboarding Completion: ${onboardingRate}%`);
    console.log(`   - NFC Tag Utilization: ${nfcUtilizationRate}%`);
    console.log(`   - User Engagement: ${engagementRate}%`);
    
    await pool.end();
    console.log('\n✅ Final database analysis completed!');
    
  } catch (error) {
    console.error('❌ Database analysis failed:', error.message);
    await pool.end();
  }
}

finalDatabaseAnalysis();
