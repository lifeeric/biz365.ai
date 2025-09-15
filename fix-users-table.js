const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function fixUsersTable() {
  try {
    console.log('🔧 FIXING USERS TABLE SCHEMA\n');
    console.log('=' .repeat(50));
    
    // Check current table structure
    console.log('📋 1. Checking current users table structure...');
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('Current columns:');
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Add missing columns
    console.log('\n📋 2. Adding missing columns...');
    
    const missingColumns = [
      { name: 'onboarding_step', type: 'INTEGER DEFAULT 0' },
      { name: 'bio', type: 'TEXT' },
      { name: 'company', type: 'VARCHAR(255)' },
      { name: 'job_title', type: 'VARCHAR(255)' },
      { name: 'social_links', type: 'JSONB' },
      { name: 'notification_preferences', type: 'JSONB' }
    ];
    
    for (const column of missingColumns) {
      const exists = columns.rows.some(col => col.column_name === column.name);
      
      if (!exists) {
        console.log(`Adding column: ${column.name}`);
        await pool.query(`ALTER TABLE app.users ADD COLUMN ${column.name} ${column.type}`);
        console.log(`✅ Added ${column.name}`);
      } else {
        console.log(`✅ Column ${column.name} already exists`);
      }
    }
    
    // Verify final structure
    console.log('\n📋 3. Verifying final table structure...');
    const finalColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('Final columns:');
    finalColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    console.log('\n✅ Users table schema updated successfully!');
    
  } catch (error) {
    console.error('❌ Error fixing users table:', error);
  } finally {
    await pool.end();
  }
}

fixUsersTable();
