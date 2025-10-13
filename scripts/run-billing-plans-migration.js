const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database configuration
const pool = new Pool({
  host: process.env.PGHOST || '89.117.75.191',
  port: parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'biz365_user',
  password: process.env.PGPASSWORD || 'asdfghjkl',
  ssl: false
});

async function runMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Running billing plans migration...\n');

    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'create-billing-plans.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

    // Execute the migration
    await client.query(migrationSQL);

    console.log('✅ Billing plans migration completed successfully!\n');

    // Verify the plans were created
    const result = await client.query(`
      SELECT id, name, monthly_price, yearly_price, status
      FROM app.billing_plans
      ORDER BY display_order
    `);

    console.log('📋 Available billing plans:');
    console.log('─'.repeat(80));
    result.rows.forEach(plan => {
      console.log(`
  Plan: ${plan.name}
  ID: ${plan.id}
  Monthly Price: $${plan.monthly_price}
  Yearly Price: $${plan.yearly_price}
  Status: ${plan.status}
      `);
    });
    console.log('─'.repeat(80));

    // Check subscriptions table structure
    const subsResult = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'app' 
        AND table_name = 'subscriptions'
        AND column_name IN (
          'stripe_subscription_id',
          'stripe_customer_id',
          'billing_cycle',
          'current_period_start',
          'current_period_end',
          'canceled_at'
        )
      ORDER BY column_name
    `);

    console.log('\n✅ Subscriptions table Stripe columns:');
    console.log('─'.repeat(80));
    subsResult.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type}`);
    });
    console.log('─'.repeat(80));

    console.log('\n✅ Migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('  1. Configure Stripe price IDs in the billing_plans table');
    console.log('  2. Set STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY in environment');
    console.log('  3. Configure Stripe webhook endpoint');
    console.log('  4. Test payment flow from frontend\n');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();

