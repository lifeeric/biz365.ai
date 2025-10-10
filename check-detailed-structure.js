const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function checkDetailedStructure() {
  try {
    console.log('🔍 DETAILED BUSINESS STRUCTURE ANALYSIS\n');
    console.log('=' * 60);

    // Check organizations table structure
    console.log('\n🏢 ORGANIZATIONS TABLE:');
    const orgColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'organizations'
      ORDER BY ordinal_position
    `);
    
    orgColumns.rows.forEach(col => {
      const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
      const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
      console.log(`   📌 ${col.column_name}: ${col.data_type} ${nullable}${defaultVal}`);
    });

    // Check customers table structure
    console.log('\n👥 CUSTOMERS TABLE:');
    const customerColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'customers'
      ORDER BY ordinal_position
    `);
    
    customerColumns.rows.forEach(col => {
      const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
      const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
      console.log(`   📌 ${col.column_name}: ${col.data_type} ${nullable}${defaultVal}`);
    });

    // Check users table structure
    console.log('\n👤 USERS TABLE:');
    const userColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      AND column_name IN ('id', 'email', 'organization_id', 'role', 'is_active')
      ORDER BY ordinal_position
    `);
    
    userColumns.rows.forEach(col => {
      const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
      const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';
      console.log(`   📌 ${col.column_name}: ${col.data_type} ${nullable}${defaultVal}`);
    });

    // Check membership tables structure
    console.log('\n💎 MEMBERSHIP TABLES STRUCTURE:');
    
    console.log('\n   📋 membership_plans:');
    const planColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'membership_plans'
      AND column_name IN ('id', 'organization_id', 'name', 'type', 'status', 'price')
      ORDER BY ordinal_position
    `);
    
    planColumns.rows.forEach(col => {
      const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
      console.log(`      📌 ${col.column_name}: ${col.data_type} ${nullable}`);
    });

    console.log('\n   📋 memberships:');
    const membershipColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'memberships'
      AND column_name IN ('id', 'organization_id', 'plan_id', 'customer_id', 'status')
      ORDER BY ordinal_position
    `);
    
    membershipColumns.rows.forEach(col => {
      const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
      console.log(`      📌 ${col.column_name}: ${col.data_type} ${nullable}`);
    });

    // Check customer segments structure
    console.log('\n📊 CUSTOMER SEGMENTS:');
    const segmentColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'customer_segments'
      ORDER BY ordinal_position
    `);
    
    segmentColumns.rows.forEach(col => {
      const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
      console.log(`   📌 ${col.column_name}: ${col.data_type} ${nullable}`);
    });

    // Check actual data relationships
    console.log('\n🔗 DATA RELATIONSHIPS:');
    
    // Check user-organization relationship
    try {
      const userOrgData = await pool.query(`
        SELECT 
          u.role,
          COUNT(*) as count
        FROM app.users u
        WHERE u.organization_id IS NOT NULL
        GROUP BY u.role
        ORDER BY count DESC
      `);
      
      console.log('\n   👤 Users by Role:');
      userOrgData.rows.forEach(row => {
        console.log(`      📌 ${row.role}: ${row.count} users`);
      });
      
    } catch (error) {
      console.log('   ❌ Could not fetch user role data:', error.message);
    }

    // Check customer-organization relationship
    try {
      const customerOrgData = await pool.query(`
        SELECT 
          c.organization_id,
          COUNT(*) as customer_count,
          COUNT(CASE WHEN c.created_at > NOW() - INTERVAL '30 days' THEN 1 END) as recent_customers
        FROM app.customers c
        WHERE c.organization_id IS NOT NULL
        GROUP BY c.organization_id
        ORDER BY customer_count DESC
      `);
      
      console.log('\n   👥 Customers by Organization:');
      customerOrgData.rows.forEach(row => {
        console.log(`      📌 Org ${row.organization_id}: ${row.customer_count} customers (${row.recent_customers} recent)`);
      });
      
    } catch (error) {
      console.log('   ❌ Could not fetch customer organization data:', error.message);
    }

    // Check customer segments data
    try {
      const segmentData = await pool.query(`
        SELECT 
          segment_name,
          COUNT(*) as customer_count,
          organization_id
        FROM app.customer_segments
        GROUP BY segment_name, organization_id
        ORDER BY customer_count DESC
        LIMIT 10
      `);
      
      console.log('\n   📊 Customer Segments:');
      segmentData.rows.forEach(seg => {
        console.log(`      📌 ${seg.segment_name}: ${seg.customer_count} customers (Org: ${seg.organization_id})`);
      });
      
    } catch (error) {
      console.log('   ❌ Could not fetch segment data:', error.message);
    }

    // Check campaign sequences for automation
    console.log('\n🤖 AUTOMATION CAPABILITIES:');
    try {
      const sequenceColumns = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'campaign_sequences'
        ORDER BY ordinal_position
      `);
      
      console.log('\n   📋 campaign_sequences structure:');
      sequenceColumns.rows.forEach(col => {
        const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
        console.log(`      📌 ${col.column_name}: ${col.data_type} ${nullable}`);
      });
      
    } catch (error) {
      console.log('   ❌ Could not fetch sequence structure:', error.message);
    }

    // Check analytics tables
    console.log('\n📈 ANALYTICS CAPABILITIES:');
    try {
      const analyticsTables = await pool.query(`
        SELECT table_name, COUNT(*) as column_count
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name LIKE '%analytics%'
        GROUP BY table_name
        ORDER BY table_name
      `);
      
      console.log('\n   📊 Analytics Tables:');
      analyticsTables.rows.forEach(table => {
        console.log(`      📌 ${table.table_name}: ${table.column_count} columns`);
      });
      
    } catch (error) {
      console.log('   ❌ Could not fetch analytics tables:', error.message);
    }

    console.log(`\n${'='.repeat(60)}`);
    console.log('✅ Detailed structure analysis complete!');

  } catch (error) {
    console.error('❌ Error analyzing detailed structure:', error.message);
  } finally {
    await pool.end();
  }
}

checkDetailedStructure();
