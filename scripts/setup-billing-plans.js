const { Pool } = require('pg');

// Database configuration
const pool = new Pool({
  host: process.env.PGHOST || '89.117.75.191',
  port: parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'biz365_user',
  password: process.env.PGPASSWORD || 'asdfghjkl',
  ssl: false
});

async function setupBillingPlans() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Setting up billing plans...\n');

    // Check if billing_plans table exists
    const tableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'billing_plans'
      );
    `);

    if (!tableCheck.rows[0].exists) {
      console.log('❌ billing_plans table does not exist. Please run the migration first.');
      console.log('   Contact your database administrator to run: migrations/create-billing-plans.sql\n');
      process.exit(1);
    }

    console.log('✅ billing_plans table exists\n');

    // Check existing plans
    const existingPlans = await client.query(`
      SELECT id, name, monthly_price, yearly_price, status
      FROM app.billing_plans
      ORDER BY display_order
    `);

    if (existingPlans.rows.length > 0) {
      console.log('📋 Existing billing plans:');
      console.log('─'.repeat(80));
      existingPlans.rows.forEach(plan => {
        console.log(`
  Plan: ${plan.name}
  ID: ${plan.id}
  Monthly Price: $${plan.monthly_price}
  Yearly Price: $${plan.yearly_price}
  Status: ${plan.status}
        `);
      });
      console.log('─'.repeat(80));
      console.log('\n✅ Billing plans already exist. No action needed.\n');
    } else {
      console.log('📝 No billing plans found. Inserting default plans...\n');

      // Insert default plans
      await client.query(`
        INSERT INTO app.billing_plans (
          name,
          description,
          monthly_price,
          yearly_price,
          currency,
          features,
          limits,
          display_order,
          status
        ) VALUES 
        (
          'Starter',
          'Perfect for small businesses getting started',
          29.00,
          290.00,
          'USD',
          '["Up to 500 customers", "1,000 SMS/month", "5,000 emails/month", "500 WhatsApp messages/month", "Basic analytics", "Email support"]'::jsonb,
          '{"customers": 500, "smsPerMonth": 1000, "emailPerMonth": 5000, "whatsappPerMonth": 500}'::jsonb,
          1,
          'active'
        ),
        (
          'Professional',
          'For growing businesses with advanced needs',
          79.00,
          790.00,
          'USD',
          '["Up to 2,500 customers", "5,000 SMS/month", "25,000 emails/month", "2,500 WhatsApp messages/month", "Advanced analytics", "Campaign automation", "Priority support"]'::jsonb,
          '{"customers": 2500, "smsPerMonth": 5000, "emailPerMonth": 25000, "whatsappPerMonth": 2500}'::jsonb,
          2,
          'active'
        ),
        (
          'Enterprise',
          'For large organizations with unlimited needs',
          199.00,
          1990.00,
          'USD',
          '["Unlimited customers", "25,000 SMS/month", "Unlimited emails", "10,000 WhatsApp messages/month", "Custom analytics", "Advanced automation", "Dedicated support", "API access", "Custom integrations"]'::jsonb,
          '{"customers": -1, "smsPerMonth": 25000, "emailPerMonth": -1, "whatsappPerMonth": 10000}'::jsonb,
          3,
          'active'
        )
      `);

      console.log('✅ Default billing plans inserted!\n');

      // Show the new plans
      const newPlans = await client.query(`
        SELECT id, name, monthly_price, yearly_price, status
        FROM app.billing_plans
        ORDER BY display_order
      `);

      console.log('📋 New billing plans:');
      console.log('─'.repeat(80));
      newPlans.rows.forEach(plan => {
        console.log(`
  Plan: ${plan.name}
  ID: ${plan.id}
  Monthly Price: $${plan.monthly_price}
  Yearly Price: $${plan.yearly_price}
  Status: ${plan.status}
        `);
      });
      console.log('─'.repeat(80));
    }

    // Check subscriptions table structure
    const subsColumns = await client.query(`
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

    if (subsColumns.rows.length > 0) {
      console.log('\n✅ Subscriptions table Stripe columns:');
      console.log('─'.repeat(80));
      subsColumns.rows.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type}`);
      });
      console.log('─'.repeat(80));
    } else {
      console.log('\n⚠️  WARNING: Subscriptions table does not have Stripe columns.');
      console.log('   Contact your database administrator to add these columns.');
      console.log('   See: migrations/create-billing-plans.sql (commented section)\n');
    }

    console.log('\n✅ Setup completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('  1. Configure Stripe price IDs in the billing_plans table');
    console.log('  2. Set STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY in environment');
    console.log('  3. Configure Stripe webhook endpoint');
    console.log('  4. Test payment flow from frontend\n');

  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

setupBillingPlans();

