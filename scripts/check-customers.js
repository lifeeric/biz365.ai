const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function checkCustomers() {
  try {
    const result = await pool.query(`
      SELECT id, firstname, lastname, mobile_number, email, organization_id
      FROM app.customers 
      LIMIT 10
    `);
    
    console.log('Customers:');
    result.rows.forEach(c => {
      console.log(`- ${c.firstname} ${c.lastname}: ${c.mobile_number || 'No mobile'} (${c.email || 'No email'}) [Org: ${c.organization_id}]`);
    });
    
    console.log(`\nTotal customers: ${result.rows.length}`);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    pool.end();
  }
}

checkCustomers();
