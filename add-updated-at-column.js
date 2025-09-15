const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function addUpdatedAtColumn() {
  try {
    console.log('🔧 ADDING UPDATED_AT COLUMN\n');
    console.log('=' .repeat(50));
    
    // Add updated_at column to users table
    console.log('📋 Adding updated_at column to users table...');
    
    try {
      await pool.query(`ALTER TABLE app.users ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()`);
      console.log('✅ Added updated_at column to users table');
    } catch (error) {
      if (error.code === '42701') {
        console.log('✅ updated_at column already exists in users table');
      } else {
        console.log('❌ Error adding updated_at column:', error.message);
      }
    }
    
    // Add updated_at column to organizations table
    console.log('\n📋 Adding updated_at column to organizations table...');
    
    try {
      await pool.query(`ALTER TABLE app.organizations ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()`);
      console.log('✅ Added updated_at column to organizations table');
    } catch (error) {
      if (error.code === '42701') {
        console.log('✅ updated_at column already exists in organizations table');
      } else {
        console.log('❌ Error adding updated_at column:', error.message);
      }
    }
    
    // Verify users table structure
    console.log('\n📋 Verifying users table structure...');
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('Users table columns:');
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    console.log('\n✅ Database schema updated successfully!');
    
  } catch (error) {
    console.error('❌ Error adding updated_at column:', error);
  } finally {
    await pool.end();
  }
}

addUpdatedAtColumn();
