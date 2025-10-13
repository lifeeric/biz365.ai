const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.PGHOST || '89.117.75.191',
  port: parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'biz365_user',
  password: process.env.PGPASSWORD || 'asdfghjkl',
  ssl: false
});

async function checkSchema() {
  const client = await pool.connect();
  
  try {
    console.log('🔍 Checking billing_plans table schema...\n');

    const result = await client.query(`
      SELECT column_name, data_type, character_maximum_length, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'billing_plans'
      ORDER BY ordinal_position
    `);

    if (result.rows.length === 0) {
      console.log('❌ billing_plans table does not exist\n');
    } else {
      console.log('✅ billing_plans table structure:');
      console.log('─'.repeat(80));
      result.rows.forEach(col => {
        console.log(`  ${col.column_name.padEnd(30)} ${col.data_type.padEnd(20)} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
      });
      console.log('─'.repeat(80));
    }

    // Check subscriptions table
    console.log('\n🔍 Checking subscriptions table Stripe columns...\n');

    const subsResult = await client.query(`
      SELECT column_name, data_type, character_maximum_length, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'subscriptions'
      ORDER BY ordinal_position
    `);

    console.log('✅ subscriptions table structure:');
    console.log('─'.repeat(80));
    subsResult.rows.forEach(col => {
      console.log(`  ${col.column_name.padEnd(30)} ${col.data_type.padEnd(20)} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    console.log('─'.repeat(80));

    // Check if there are any plans
    const plansResult = await client.query(`
      SELECT * FROM app.billing_plans LIMIT 5
    `);

    if (plansResult.rows.length > 0) {
      console.log('\n📋 Existing plans:');
      console.log(JSON.stringify(plansResult.rows, null, 2));
    } else {
      console.log('\n📋 No plans found in billing_plans table');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

checkSchema();

