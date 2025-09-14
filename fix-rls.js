const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function fixRLS() {
  const client = await pool.connect();
  
  try {
    console.log('🔍 Checking current RLS status...');
    
    // Check current RLS status
    const rlsCheck = await client.query(`
      SELECT relname, relrowsecurity 
      FROM pg_class 
      WHERE relnamespace = 'app'::regnamespace 
        AND relname IN ('users','organizations','stores','campaigns','nfc_tags')
    `);
    
    console.log('Current RLS status:', rlsCheck.rows);
    
    // Disable RLS on all tables
    console.log('🔧 Disabling RLS on app tables...');
    await client.query('ALTER TABLE app.users DISABLE ROW LEVEL SECURITY');
    await client.query('ALTER TABLE app.organizations DISABLE ROW LEVEL SECURITY');
    await client.query('ALTER TABLE app.stores DISABLE ROW LEVEL SECURITY');
    await client.query('ALTER TABLE app.campaigns DISABLE ROW LEVEL SECURITY');
    await client.query('ALTER TABLE app.nfc_tags DISABLE ROW LEVEL SECURITY');
    
    // Verify RLS is disabled
    const rlsCheckAfter = await client.query(`
      SELECT relname, relrowsecurity 
      FROM pg_class 
      WHERE relnamespace = 'app'::regnamespace 
        AND relname IN ('users','organizations','stores','campaigns','nfc_tags')
    `);
    
    console.log('RLS status after fix:', rlsCheckAfter.rows);
    
    // Test insert capability
    console.log('🧪 Testing insert capability...');
    await client.query(`
      INSERT INTO app.users (email, first_name, last_name, name, created_at) 
      VALUES ('test@example.com', 'Test', 'User', 'Test User', NOW())
      ON CONFLICT (email) DO NOTHING
    `);
    
    // Clean up test data
    await client.query(`DELETE FROM app.users WHERE email = 'test@example.com'`);
    
    console.log('✅ RLS fix completed successfully!');
    console.log('✅ Database inserts should now work');
    
  } catch (error) {
    console.error('❌ Error fixing RLS:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

fixRLS().catch(console.error);
