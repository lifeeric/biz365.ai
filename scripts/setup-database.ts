import fs from 'fs';
import path from 'path';
import Database from '../src/lib/database';

async function setupDatabase() {
  console.log('🚀 Setting up Biz365 database...');
  
  try {
    const db = Database.getInstance();
    
    // Read and execute migration file
    const migrationPath = path.join(__dirname, '../db/migrations/001_initial_schema.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📝 Executing initial schema migration...');
    await db.query(migrationSQL);
    
    console.log('✅ Database setup completed successfully!');
    console.log('📊 Created tables: organizations, users, customers, nfc_tags, analytics');
    console.log('🔑 Created indexes and triggers for optimal performance');
    
    // Test database connection
    const testResult = await db.query('SELECT NOW() as current_time');
    console.log(`🕐 Database connection test successful: ${testResult.rows[0].current_time}`);
    
  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  } finally {
    await Database.getInstance().close();
    process.exit(0);
  }
}

// Run setup if this file is executed directly
if (require.main === module) {
  setupDatabase();
}

export default setupDatabase;
