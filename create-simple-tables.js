const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
});

async function createSimpleTables() {
  try {
    console.log('🚀 Creating Campaign System Tables (Simple Version)...\n');
    
    // Create campaigns table
    console.log('📋 Creating campaigns table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        organization_id INTEGER,
        campaign_id VARCHAR(50) UNIQUE NOT NULL,
        campaign_name VARCHAR(255) NOT NULL,
        campaign_title VARCHAR(255) NOT NULL,
        campaign_description TEXT,
        reward_type VARCHAR(50) NOT NULL,
        reward_config JSONB,
        channel VARCHAR(50) NOT NULL,
        status VARCHAR(50) DEFAULT 'draft',
        start_date TIMESTAMP WITH TIME ZONE,
        end_date TIMESTAMP WITH TIME ZONE,
        contact_display BOOLEAN DEFAULT false,
        contact_country VARCHAR(10),
        contact_number VARCHAR(20),
        theme_color VARCHAR(7),
        text_color VARCHAR(7),
        logo_url VARCHAR(500),
        banner_image_url VARCHAR(500),
        target_audience JSONB,
        campaign_link VARCHAR(500),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ campaigns table created');
    
    // Create user_credits table
    console.log('\n💰 Creating user_credits table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_credits (
        id SERIAL PRIMARY KEY,
        user_id INTEGER UNIQUE NOT NULL,
        organization_id INTEGER,
        sms_credits INTEGER DEFAULT 100,
        email_credits INTEGER DEFAULT 100,
        whatsapp_credits INTEGER DEFAULT 100,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ user_credits table created');
    
    // Create credit_system_config table
    console.log('\n⚙️ Creating credit_system_config table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS credit_system_config (
        id SERIAL PRIMARY KEY,
        config_key VARCHAR(100) UNIQUE NOT NULL,
        config_value JSONB NOT NULL,
        description TEXT,
        is_active BOOLEAN DEFAULT true,
        created_by INTEGER,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ credit_system_config table created');
    
    // Create subscription_plans table
    console.log('\n📋 Creating subscription_plans table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        id SERIAL PRIMARY KEY,
        plan_name VARCHAR(100) NOT NULL,
        plan_type VARCHAR(50) NOT NULL,
        monthly_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        currency VARCHAR(3) DEFAULT 'USD',
        features JSONB,
        is_active BOOLEAN DEFAULT true,
        created_by INTEGER,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ subscription_plans table created');
    
    // Create user_subscriptions table
    console.log('\n👤 Creating user_subscriptions table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_subscriptions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        plan_id INTEGER NOT NULL,
        subscription_status VARCHAR(50) DEFAULT 'active',
        start_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        end_date TIMESTAMP WITH TIME ZONE,
        auto_renew BOOLEAN DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ user_subscriptions table created');
    
    // Create credit_transactions table
    console.log('\n📊 Creating credit_transactions table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS credit_transactions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        organization_id INTEGER,
        campaign_id INTEGER,
        transaction_type VARCHAR(50) NOT NULL,
        channel VARCHAR(50),
        credits_amount INTEGER NOT NULL,
        description TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ credit_transactions table created');
    
    // Create credit_purchases table
    console.log('\n💳 Creating credit_purchases table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS credit_purchases (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        organization_id INTEGER,
        channel VARCHAR(50) NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price DECIMAL(10,4) NOT NULL,
        total_amount DECIMAL(10,2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'USD',
        payment_method VARCHAR(50),
        payment_status VARCHAR(50) DEFAULT 'pending',
        stripe_payment_intent_id VARCHAR(255),
        transaction_id VARCHAR(255),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP WITH TIME ZONE
      )
    `);
    console.log('✅ credit_purchases table created');
    
    // Insert initial credit system configuration
    console.log('\n🔧 Inserting initial credit system configuration...');
    await pool.query(`
      INSERT INTO credit_system_config (config_key, config_value, description, is_active) VALUES
      ('default_user_credits', '{"sms_credits": 100, "email_credits": 100, "whatsapp_credits": 100}', 'Default credits given to new users', true),
      ('sms_credit_settings', '{"chars_per_credit": 50, "credits_per_use": 1}', 'SMS credit configuration', true),
      ('email_credit_settings', '{"credits_per_use": 1}', 'Email credit configuration', true),
      ('whatsapp_credit_settings', '{"credits_per_use": 1}', 'WhatsApp credit configuration', true),
      ('credit_pricing_settings', '{"sms_credit_price": 0.0022546, "email_credit_price": 0.0013528, "whatsapp_credit_price": 0.0022546, "currency": "USD"}', 'Credit pricing configuration', true)
      ON CONFLICT (config_key) DO NOTHING
    `);
    console.log('✅ Credit system configuration inserted');
    
    // Insert default subscription plans
    console.log('\n📋 Inserting default subscription plans...');
    await pool.query(`
      INSERT INTO subscription_plans (plan_name, plan_type, monthly_price, currency, features, is_active) VALUES
      ('Free Plan', 'free', 0.00, 'USD', '{"max_campaigns": 10, "max_contacts": 1000, "support_level": "community"}', true),
      ('Professional Plan', 'paid', 100.00, 'USD', '{"max_campaigns": -1, "max_contacts": -1, "support_level": "priority"}', true),
      ('Enterprise Plan', 'enterprise', 500.00, 'USD', '{"max_campaigns": -1, "max_contacts": -1, "support_level": "dedicated"}', true)
      ON CONFLICT DO NOTHING
    `);
    console.log('✅ Default subscription plans inserted');
    
    // Verify tables were created
    console.log('\n🔍 Verifying tables...');
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('campaigns', 'user_credits', 'credit_system_config', 'subscription_plans', 'user_subscriptions', 'credit_transactions', 'credit_purchases')
      ORDER BY table_name
    `);
    
    console.log('\n✅ Campaign System Tables Created:');
    result.rows.forEach(row => {
      console.log(`   - ${row.table_name}`);
    });
    
    // Check configuration
    const configResult = await pool.query('SELECT COUNT(*) as count FROM credit_system_config');
    console.log(`\n✅ Credit system configurations: ${configResult.rows[0].count}`);
    
    // Check plans
    const plansResult = await pool.query('SELECT COUNT(*) as count FROM subscription_plans');
    console.log(`✅ Subscription plans: ${plansResult.rows[0].count}`);
    
    console.log('\n🎉 Campaign system tables created successfully!');
    
  } catch (error) {
    console.error('❌ Error creating campaign tables:', error.message);
  } finally {
    await pool.end();
  }
}

createSimpleTables();
