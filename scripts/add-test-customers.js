const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function addTestCustomers() {
  try {
    console.log('🚀 Adding test customers with mobile numbers...\n');
    
    // Get the first organization ID and user ID
    const orgResult = await pool.query('SELECT id FROM app.organizations LIMIT 1');
    if (orgResult.rows.length === 0) {
      console.log('❌ No organizations found');
      return;
    }
    
    const userResult = await pool.query('SELECT id FROM app.users LIMIT 1');
    if (userResult.rows.length === 0) {
      console.log('❌ No users found');
      return;
    }
    
    const organizationId = orgResult.rows[0].id;
    const userId = userResult.rows[0].id;
    console.log(`📊 Using organization: ${organizationId}`);
    console.log(`👤 Using user: ${userId}`);
    
    // Add test customers with mobile numbers
    const testCustomers = [
      {
        firstname: 'Alice',
        lastname: 'Johnson',
        email: 'alice.johnson@example.com',
        mobile_number: '+15551234567',
        address_line1: '123 Main St',
        city: 'New York',
        state: 'NY',
        zip: '10001',
        country: 'US',
        source: 'Manual'
      },
      {
        firstname: 'Bob',
        lastname: 'Smith',
        email: 'bob.smith@example.com',
        mobile_number: '+15551234568',
        address_line1: '456 Oak Ave',
        city: 'Los Angeles',
        state: 'CA',
        zip: '90210',
        country: 'US',
        source: 'Manual'
      },
      {
        firstname: 'Carol',
        lastname: 'Davis',
        email: 'carol.davis@example.com',
        mobile_number: '+15551234569',
        address_line1: '789 Pine St',
        city: 'Chicago',
        state: 'IL',
        zip: '60601',
        country: 'US',
        source: 'Manual'
      },
      {
        firstname: 'David',
        lastname: 'Wilson',
        email: 'david.wilson@example.com',
        mobile_number: '+15551234570',
        address_line1: '321 Elm St',
        city: 'Houston',
        state: 'TX',
        zip: '77001',
        country: 'US',
        source: 'Manual'
      },
      {
        firstname: 'Emma',
        lastname: 'Brown',
        email: 'emma.brown@example.com',
        mobile_number: '+15551234571',
        address_line1: '654 Maple Ave',
        city: 'Phoenix',
        state: 'AZ',
        zip: '85001',
        country: 'US',
        source: 'Manual'
      }
    ];
    
    let addedCount = 0;
    
    for (const customer of testCustomers) {
      try {
        const result = await pool.query(`
          INSERT INTO app.customers (
            organization_id,
            user_id,
            firstname,
            lastname,
            email,
            mobile_number,
            address_line1,
            city,
            state,
            zip,
            country,
            source,
            created_at,
            updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()
          )
          RETURNING id, firstname, lastname, mobile_number
        `, [
          organizationId,
          userId,
          customer.firstname,
          customer.lastname,
          customer.email,
          customer.mobile_number,
          customer.address_line1,
          customer.city,
          customer.state,
          customer.zip,
          customer.country,
          customer.source
        ]);
        
        const newCustomer = result.rows[0];
        console.log(`✅ Added customer: ${newCustomer.firstname} ${newCustomer.lastname} (${newCustomer.mobile_number})`);
        addedCount++;
        
      } catch (error) {
        if (error.code === '23505') {
          console.log(`⚠️  Customer ${customer.firstname} ${customer.lastname} already exists`);
        } else {
          console.error(`❌ Error adding customer ${customer.firstname} ${customer.lastname}:`, error.message);
        }
      }
    }
    
    console.log(`\n🎉 Added ${addedCount} test customers with mobile numbers!`);
    console.log('\n💡 Next steps:');
    console.log('   1. Run the loyalty balance initialization script');
    console.log('   2. Test the mobile number search functionality');
    console.log('   3. Test POS transaction loyalty point awarding');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    pool.end();
  }
}

addTestCustomers();
