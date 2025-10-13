const { Pool } = require('pg');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

async function addCustomerDemo() {
  try {
    console.log('👤 Adding demo customer...');
    
    // First, get the organization ID (assuming we're working with the main org)
    const orgResult = await pool.query(`
      SELECT id, name FROM app.organizations 
      WHERE deleted_at IS NULL 
      ORDER BY created_at ASC 
      LIMIT 1
    `);
    
    if (orgResult.rows.length === 0) {
      console.log('❌ No organizations found. Please create an organization first.');
      return;
    }
    
    const org = orgResult.rows[0];
    console.log(`📋 Working with organization: ${org.name} (ID: ${org.id})`);
    
    // Get a valid user ID from the users table
    const userResult = await pool.query(`
      SELECT id, email FROM app.users 
      WHERE deleted_at IS NULL 
      ORDER BY created_at ASC 
      LIMIT 1
    `);
    
    if (userResult.rows.length === 0) {
      console.log('❌ No users found. Please create a user first.');
      return;
    }
    
    const user = userResult.rows[0];
    console.log(`👤 Using user: ${user.email} (ID: ${user.id})`);
    
    // Check if customer already exists
    const existingCustomer = await pool.query(`
      SELECT id, email, phone, firstname, lastname 
      FROM app.customers 
      WHERE organization_id = $1 AND email = $2 AND deleted_at IS NULL
    `, [org.id, 'demo@example.com']);
    
    if (existingCustomer.rows.length > 0) {
      console.log('✅ Customer already exists:', existingCustomer.rows[0]);
      return existingCustomer.rows[0];
    }
    
    // Add new customer
    const customerResult = await pool.query(`
      INSERT INTO app.customers (
        organization_id, user_id, email, phone, firstname, lastname,
        date_of_birth, address_line1, city, state, postal_code, country,
        preferred_language, newsletter_subscribed, sms_subscribed, tags, source,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW()
      ) RETURNING *
    `, [
      org.id, // organization_id ($1)
      user.id, // user_id ($2)
      'demo@example.com', // email ($3)
      '+1234567890', // phone ($4)
      'Demo', // firstname ($5)
      'Customer', // lastname ($6)
      '1990-01-01', // date_of_birth ($7)
      '123 Demo Street', // address_line1 ($8)
      'Demo City', // city ($9)
      'Demo State', // state ($10)
      '12345', // postal_code ($11)
      'US', // country ($12)
      'en', // preferred_language ($13)
      true, // newsletter_subscribed ($14)
      true, // sms_subscribed ($15)
      JSON.stringify(['demo', 'test']), // tags ($16)
      'Manual' // source ($17)
    ]);
    
    const newCustomer = customerResult.rows[0];
    console.log('✅ Customer added successfully!');
    console.log('📋 Customer Details:');
    console.log(`   ID: ${newCustomer.id}`);
    console.log(`   Name: ${newCustomer.firstname} ${newCustomer.lastname}`);
    console.log(`   Email: ${newCustomer.email}`);
    console.log(`   Phone: ${newCustomer.phone}`);
    console.log(`   Organization: ${org.name}`);
    console.log(`   Tags: ${newCustomer.tags}`);
    console.log(`   Source: ${newCustomer.source}`);
    
    return newCustomer;
    
  } catch (error) {
    console.error('❌ Error adding customer:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the function
addCustomerDemo()
  .then(() => {
    console.log('🎉 Demo customer setup completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Failed to add demo customer:', error);
    process.exit(1);
  });
