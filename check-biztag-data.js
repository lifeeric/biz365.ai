const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function checkBizTagData() {
  try {
    console.log('🔍 CHECKING BIZTAG DATA STATUS\n');
    console.log('=' .repeat(50));
    
    // Check if nfc_tags table exists
    console.log('📋 1. Checking NFC Tags Table...');
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'nfc_tags'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ NFC Tags table does not exist!');
      return;
    }
    console.log('✅ NFC Tags table exists');
    
    // Check table structure
    console.log('\n📋 2. Checking Table Structure...');
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_tags'
      ORDER BY ordinal_position;
    `);
    
    console.log('Table columns:');
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check total count
    console.log('\n📋 3. Checking Data Count...');
    const countResult = await pool.query('SELECT COUNT(*) as total FROM app.nfc_tags');
    const totalTags = parseInt(countResult.rows[0].total);
    console.log(`Total NFC Tags: ${totalTags}`);
    
    if (totalTags === 0) {
      console.log('❌ No NFC tags found in database');
      
      // Check if there are any organizations
      console.log('\n📋 4. Checking Organizations...');
      const orgCount = await pool.query('SELECT COUNT(*) as total FROM app.organizations');
      console.log(`Total Organizations: ${orgCount.rows[0].total}`);
      
      // Check users
      console.log('\n📋 5. Checking Users...');
      const userCount = await pool.query('SELECT COUNT(*) as total FROM app.users');
      console.log(`Total Users: ${userCount.rows[0].total}`);
      
      if (orgCount.rows[0].total > 0) {
        console.log('\n📋 6. Sample Organizations:');
        const orgs = await pool.query('SELECT id, name, created_at FROM app.organizations LIMIT 5');
        orgs.rows.forEach(org => {
          console.log(`  - ${org.name} (ID: ${org.id}) - Created: ${org.created_at}`);
        });
      }
      
      if (userCount.rows[0].total > 0) {
        console.log('\n📋 7. Sample Users:');
        const users = await pool.query('SELECT id, email, first_name, last_name, created_at FROM app.users LIMIT 5');
        users.rows.forEach(user => {
          console.log(`  - ${user.email} (${user.first_name} ${user.last_name}) - Created: ${user.created_at}`);
        });
      }
      
    } else {
      console.log('\n📋 4. Sample NFC Tags:');
      const sampleTags = await pool.query(`
        SELECT id, uid, title, description, redirect_url, is_active, created_at, click_count
        FROM app.nfc_tags 
        ORDER BY created_at DESC 
        LIMIT 5
      `);
      
      sampleTags.rows.forEach(tag => {
        console.log(`  - ${tag.title || 'Untitled'} (UID: ${tag.uid})`);
        console.log(`    Redirect: ${tag.redirect_url || 'Not set'}`);
        console.log(`    Active: ${tag.is_active ? 'Yes' : 'No'}`);
        console.log(`    Clicks: ${tag.click_count || 0}`);
        console.log(`    Created: ${tag.created_at}`);
        console.log('');
      });
      
      // Check analytics
      console.log('\n📋 5. Checking Analytics...');
      const analyticsCount = await pool.query('SELECT COUNT(*) as total FROM app.analytics WHERE event_type = \'nfc_click\'');
      console.log(`Total NFC Click Events: ${analyticsCount.rows[0].total}`);
    }
    
    // Check if there are any import scripts or backup data
    console.log('\n📋 8. Checking for Import Scripts...');
    const fs = require('fs');
    const importFiles = [
      'import-nfc-tags.sql',
      'import-nfc-simple.js',
      'import-nfc-tags.js'
    ];
    
    importFiles.forEach(file => {
      if (fs.existsSync(file)) {
        console.log(`✅ Found: ${file}`);
      } else {
        console.log(`❌ Missing: ${file}`);
      }
    });
    
    console.log('\n🎯 RECOMMENDATIONS:');
    if (totalTags === 0) {
      console.log('1. No BizTag data found - you may need to:');
      console.log('   - Import your existing BizTag data');
      console.log('   - Create new BizTags through the dashboard');
      console.log('   - Check if data was stored in a different table');
      console.log('   - Restore from backup if available');
    } else {
      console.log('1. BizTag data exists - check if:');
      console.log('   - User authentication is working properly');
      console.log('   - Organization ID matches between user and tags');
      console.log('   - API endpoints are returning correct data');
    }
    
  } catch (error) {
    console.error('❌ Error checking BizTag data:', error);
  } finally {
    await pool.end();
  }
}

checkBizTagData();
