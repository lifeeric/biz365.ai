#!/usr/bin/env node

/**
 * Script to initialize existing customers with loyalty balances
 * Creates loyalty balances for all existing customers based on their mobile numbers
 */

const { Pool } = require('pg');

// Load environment variables
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function initializeCustomerLoyaltyBalances() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting Customer Loyalty Balance Initialization...\n');
    
    // Get all existing customers
    console.log('📋 Fetching existing customers...');
    const customersResult = await client.query(`
      SELECT 
        c.id,
        c.organization_id,
        c.firstname,
        c.lastname,
        c.mobile_number,
        c.email,
        c.lifetime_value,
        c.order_count,
        c.last_order_at,
        c.created_at
      FROM app.customers c
      WHERE c.mobile_number IS NOT NULL 
      AND c.mobile_number != ''
      ORDER BY c.created_at ASC
    `);
    
    const customers = customersResult.rows;
    console.log(`✅ Found ${customers.length} customers with mobile numbers\n`);
    
    if (customers.length === 0) {
      console.log('⚠️  No customers found with mobile numbers. Nothing to initialize.');
      return;
    }
    
    // Group customers by organization
    const customersByOrg = {};
    customers.forEach(customer => {
      if (!customersByOrg[customer.organization_id]) {
        customersByOrg[customer.organization_id] = [];
      }
      customersByOrg[customer.organization_id].push(customer);
    });
    
    console.log(`📊 Customers grouped by ${Object.keys(customersByOrg).length} organization(s)\n`);
    
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;
    let totalErrors = 0;
    
    // Process each organization
    for (const [organizationId, orgCustomers] of Object.entries(customersByOrg)) {
      console.log(`🏢 Processing organization ${organizationId} (${orgCustomers.length} customers)...`);
      
      // Get or create loyalty program for this organization
      let loyaltyProgram;
      try {
        const programResult = await client.query(`
          SELECT * FROM app.loyalty_programs
          WHERE organization_id = $1 AND is_active = true
          ORDER BY created_at ASC
          LIMIT 1
        `, [organizationId]);
        
        if (programResult.rows.length > 0) {
          loyaltyProgram = programResult.rows[0];
          console.log(`   ✅ Using existing loyalty program: ${loyaltyProgram.program_name}`);
        } else {
          // Create default loyalty program
          const createProgramResult = await client.query(`
            INSERT INTO app.loyalty_programs (
              organization_id,
              program_name,
              program_description,
              points_per_dollar,
              dollar_per_point,
              min_purchase_amount,
              max_points_per_transaction,
              min_points_to_redeem,
              points_expire_days,
              auto_expire_enabled,
              enable_tiers,
              tier_calculation_method
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
            )
            RETURNING *
          `, [
            organizationId,
            'Biz365 Loyalty Program',
            'Default loyalty program for Biz365 customers',
            1.0, // 1 point per $1
            0.01, // $0.01 per point
            1.0, // Min $1 purchase
            1000, // Max 1000 points per transaction
            100, // Min 100 points to redeem
            365, // Points expire after 1 year
            true, // Auto expire enabled
            true, // Enable tiers
            'points' // Tier calculation method
          ]);
          
          loyaltyProgram = createProgramResult.rows[0];
          console.log(`   ✅ Created new loyalty program: ${loyaltyProgram.program_name}`);
          
          // Create default tiers
          const tiers = [
            { name: 'Bronze', level: 1, color: '#CD7F32', minPoints: 0, multiplier: 1.0, benefits: ['Welcome bonus', 'Basic rewards'] },
            { name: 'Silver', level: 2, color: '#C0C0C0', minPoints: 1000, multiplier: 1.2, benefits: ['20% bonus points', 'Priority support'] },
            { name: 'Gold', level: 3, color: '#FFD700', minPoints: 5000, multiplier: 1.5, benefits: ['50% bonus points', 'Exclusive offers', 'Free shipping'] },
            { name: 'VIP', level: 4, color: '#8B4513', minPoints: 15000, multiplier: 2.0, benefits: ['100% bonus points', 'Personal manager', 'Early access', 'Special events'] }
          ];
          
          for (const tier of tiers) {
            await client.query(`
              INSERT INTO app.loyalty_tiers (
                loyalty_program_id, tier_name, tier_level, tier_color,
                min_points, bonus_multiplier, special_benefits
              ) VALUES ($1, $2, $3, $4, $5, $6, $7)
            `, [
              loyaltyProgram.id,
              tier.name,
              tier.level,
              tier.color,
              tier.minPoints,
              tier.multiplier,
              tier.benefits
            ]);
          }
          
          console.log(`   ✅ Created ${tiers.length} default tiers`);
        }
      } catch (error) {
        console.error(`   ❌ Error with loyalty program for organization ${organizationId}:`, error.message);
        continue;
      }
      
      // Process customers for this organization
      for (const customer of orgCustomers) {
        try {
          totalProcessed++;
          
          // Format mobile number to US format
          const formattedMobile = formatUSPhone(customer.mobile_number);
          
          // Check if loyalty balance already exists
          const existingBalanceResult = await client.query(`
            SELECT * FROM app.customer_loyalty_balances
            WHERE organization_id = $1 AND customer_mobile = $2
          `, [organizationId, formattedMobile]);
          
          if (existingBalanceResult.rows.length > 0) {
            // Update existing balance with customer data
            const existingBalance = existingBalanceResult.rows[0];
            
            await client.query(`
              UPDATE app.customer_loyalty_balances
              SET 
                customer_id = $1,
                lifetime_spend_usd = COALESCE($2, lifetime_spend_usd),
                total_transactions = COALESCE($3, total_transactions),
                last_purchase_at = COALESCE($4, last_purchase_at),
                updated_at = NOW()
              WHERE id = $5
            `, [
              customer.id,
              customer.lifetime_value || 0,
              customer.order_count || 0,
              customer.last_order_at,
              existingBalance.id
            ]);
            
            totalUpdated++;
            console.log(`   ✅ Updated loyalty balance for ${customer.firstname} ${customer.lastname} (${formattedMobile})`);
          } else {
            // Create new loyalty balance
            await client.query(`
              INSERT INTO app.customer_loyalty_balances (
                organization_id,
                customer_id,
                loyalty_program_id,
                customer_mobile,
                current_points,
                lifetime_points_earned,
                lifetime_points_redeemed,
                pending_points,
                expired_points,
                lifetime_spend_usd,
                last_purchase_amount_usd,
                average_purchase_usd,
                total_transactions,
                first_purchase_at,
                last_purchase_at,
                is_active,
                is_blocked
              ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17
              )
            `, [
              organizationId,
              customer.id,
              loyaltyProgram.id,
              formattedMobile,
              0, // current_points
              0, // lifetime_points_earned
              0, // lifetime_points_redeemed
              0, // pending_points
              0, // expired_points
              customer.lifetime_value || 0, // lifetime_spend_usd
              0, // last_purchase_amount_usd
              0, // average_purchase_usd
              customer.order_count || 0, // total_transactions
              customer.last_order_at, // first_purchase_at
              customer.last_order_at, // last_purchase_at
              true, // is_active
              false // is_blocked
            ]);
            
            totalCreated++;
            console.log(`   ✅ Created loyalty balance for ${customer.firstname} ${customer.lastname} (${formattedMobile})`);
          }
        } catch (error) {
          totalErrors++;
          console.error(`   ❌ Error processing customer ${customer.firstname} ${customer.lastname}:`, error.message);
        }
      }
      
      console.log(`   📊 Organization ${organizationId} completed\n`);
    }
    
    // Summary
    console.log('🎉 Customer Loyalty Balance Initialization Complete!\n');
    console.log('📊 Summary:');
    console.log(`   ✅ Total customers processed: ${totalProcessed}`);
    console.log(`   ✅ New loyalty balances created: ${totalCreated}`);
    console.log(`   ✅ Existing loyalty balances updated: ${totalUpdated}`);
    console.log(`   ❌ Errors encountered: ${totalErrors}`);
    
    if (totalErrors === 0) {
      console.log('\n🎯 All customers now have loyalty balances!');
      console.log('💡 Next steps:');
      console.log('   1. Test the mobile number search functionality');
      console.log('   2. Verify loyalty points display in customer module');
      console.log('   3. Test POS transaction loyalty point awarding');
    } else {
      console.log('\n⚠️  Some errors occurred. Please review the logs above.');
    }
    
  } catch (error) {
    console.error('❌ Initialization failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Format phone number to US format
 */
function formatUSPhone(phone) {
  if (!phone) return '';
  
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');
  
  // If it starts with 1 and has 11 digits, it's already in E.164 format
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }
  
  // If it has 10 digits, add +1 prefix
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  
  // Return as-is if it doesn't match expected format
  return phone;
}

// Run the initialization
initializeCustomerLoyaltyBalances()
  .then(() => {
    console.log('\n✅ Initialization completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Initialization failed:', error);
    process.exit(1);
  })
  .finally(() => {
    pool.end();
  });
