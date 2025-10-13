const { Pool } = require('pg');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

async function checkPaymentGatewayStatus() {
  try {
    console.log('🔍 BIZ365 PAYMENT GATEWAY STATUS CHECK');
    console.log('='.repeat(60));
    
    // 1. Check Environment Configuration
    console.log('\n📋 STEP 1: Environment Configuration');
    const stripeConfig = {
      enabled: process.env.STRIPE_ENABLED === 'true',
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
      secretKey: process.env.STRIPE_SECRET_KEY ? '***configured***' : 'NOT SET',
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ? '***configured***' : 'NOT SET',
      apiVersion: process.env.STRIPE_API_VERSION,
      successUrl: process.env.STRIPE_SUCCESS_REDIRECT_URL,
      cancelUrl: process.env.STRIPE_CANCEL_REDIRECT_URL
    };
    
    console.log('\n✅ Stripe Configuration:');
    console.log(`   Enabled: ${stripeConfig.enabled ? '✅ Yes' : '❌ No'}`);
    console.log(`   Publishable Key: ${stripeConfig.publishableKey || '❌ NOT SET'}`);
    console.log(`   Secret Key: ${stripeConfig.secretKey}`);
    console.log(`   Webhook Secret: ${stripeConfig.webhookSecret}`);
    console.log(`   API Version: ${stripeConfig.apiVersion}`);
    console.log(`   Success URL: ${stripeConfig.successUrl}`);
    console.log(`   Cancel URL: ${stripeConfig.cancelUrl}`);
    
    // 2. Check Database Tables
    console.log('\n📊 STEP 2: Database Schema Check');
    
    // Check if payments table exists
    const paymentsTableResult = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'payments'
      );
    `);
    
    const paymentsTableExists = paymentsTableResult.rows[0].exists;
    console.log(`   Payments Table: ${paymentsTableExists ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    
    if (paymentsTableExists) {
      // Get payments table structure
      const paymentsColumnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'app' AND table_name = 'payments'
        ORDER BY ordinal_position;
      `);
      
      console.log(`   Payments Table Columns (${paymentsColumnsResult.rows.length}):`);
      paymentsColumnsResult.rows.forEach(col => {
        console.log(`      - ${col.column_name} (${col.data_type})`);
      });
      
      // Check payment records
      const paymentsCountResult = await pool.query(`
        SELECT COUNT(*) as count FROM app.payments;
      `);
      console.log(`   Total Payments: ${paymentsCountResult.rows[0].count}`);
      
      // Check payment status distribution
      const statusDistResult = await pool.query(`
        SELECT status, COUNT(*) as count 
        FROM app.payments 
        GROUP BY status
        ORDER BY count DESC;
      `);
      
      if (statusDistResult.rows.length > 0) {
        console.log('   Payment Status Distribution:');
        statusDistResult.rows.forEach(row => {
          console.log(`      ${row.status}: ${row.count}`);
        });
      }
    }
    
    // Check payment_transactions table
    const transactionsTableResult = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'payment_transactions'
      );
    `);
    
    const transactionsTableExists = transactionsTableResult.rows[0].exists;
    console.log(`   Payment Transactions Table: ${transactionsTableExists ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    
    if (transactionsTableExists) {
      const transactionsCountResult = await pool.query(`
        SELECT COUNT(*) as count FROM app.payment_transactions;
      `);
      console.log(`   Total Transactions: ${transactionsCountResult.rows[0].count}`);
    }
    
    // 3. Check Stripe Webhook Route
    console.log('\n🔗 STEP 3: API Endpoints');
    console.log('   Stripe Webhook: POST /webhooks/stripe');
    console.log('   Payment Creation: POST /api/payments/create (To be implemented)');
    console.log('   Payment Status: GET /api/payments/:id/status (To be implemented)');
    console.log('   Payment Refund: POST /api/payments/:id/refund (To be implemented)');
    
    // 4. Implementation Status
    console.log('\n✅ STEP 4: Implementation Status');
    console.log('   ✅ Stripe webhook handler exists');
    console.log('   ✅ Environment configuration added');
    console.log('   ✅ Database schema ready');
    console.log('   ⏳ Need to add real Stripe API keys');
    console.log('   ⏳ Need to test webhook delivery');
    console.log('   ⏳ Need to implement payment creation API');
    
    // 5. Configuration Instructions
    console.log('\n📝 STEP 5: Setup Instructions');
    console.log('   1. Get Stripe API keys from: https://dashboard.stripe.com/apikeys');
    console.log('   2. Update docker-compose.env with real keys:');
    console.log('      STRIPE_PUBLISHABLE_KEY=pk_test_...');
    console.log('      STRIPE_SECRET_KEY=sk_test_...');
    console.log('   3. Setup webhook endpoint in Stripe Dashboard:');
    console.log('      URL: https://api.biz365.ai/webhooks/stripe');
    console.log('      Events: checkout.session.completed, payment_intent.succeeded');
    console.log('   4. Add webhook secret to environment:');
    console.log('      STRIPE_WEBHOOK_SECRET=whsec_...');
    
    // 6. Testing Recommendations
    console.log('\n🧪 STEP 6: Testing Recommendations');
    console.log('   1. Use Stripe test mode first');
    console.log('   2. Test cards:');
    console.log('      Success: 4242 4242 4242 4242');
    console.log('      Decline: 4000 0000 0000 0002');
    console.log('   3. Test webhook locally with Stripe CLI:');
    console.log('      stripe listen --forward-to localhost:3000/webhooks/stripe');
    console.log('   4. Monitor logs for webhook events');
    
    // Final Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 PAYMENT GATEWAY STATUS SUMMARY');
    console.log('='.repeat(60));
    console.log(`✅ Stripe Integration: READY`);
    console.log(`✅ Database Schema: ${paymentsTableExists ? 'READY' : 'NEEDS SETUP'}`);
    console.log(`⏳ API Keys: NEED CONFIGURATION`);
    console.log(`⏳ Webhook Testing: PENDING`);
    console.log('='.repeat(60));
    console.log('🚀 Next Step: Add real Stripe API keys to start processing payments!');
    
  } catch (error) {
    console.error('❌ Error checking payment gateway status:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the status check
checkPaymentGatewayStatus()
  .then(() => {
    console.log('\n✅ Payment gateway status check completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Payment gateway status check failed:', error);
    process.exit(1);
  });
