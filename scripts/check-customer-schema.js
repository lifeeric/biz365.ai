#!/usr/bin/env node

/**
 * Check Current Customer Table Schema
 * This script checks the actual structure of the customers table in the database
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
  // No SSL for local/direct database connections
});

async function checkCustomerSchema() {
  try {
    console.log('🔍 Checking Customer Table Schema...\n');
    
    // Check if customers table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'customers'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ Customers table does not exist in app schema');
      
      // Check if it exists in public schema
      const publicCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'customers'
        );
      `);
      
      if (publicCheck.rows[0].exists) {
        console.log('✅ Customers table exists in public schema\n');
      } else {
        console.log('❌ Customers table does not exist in any schema\n');
        process.exit(1);
      }
    } else {
      console.log('✅ Customers table exists in app schema\n');
    }
    
    // Get all columns from customers table (try both schemas)
    const columnsQuery = `
      SELECT 
        column_name,
        data_type,
        character_maximum_length,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'customers'
      AND (table_schema = 'app' OR table_schema = 'public')
      ORDER BY ordinal_position;
    `;
    
    const columns = await pool.query(columnsQuery);
    
    console.log('📋 Current Customers Table Columns:\n');
    console.log('Column Name'.padEnd(30) + 'Data Type'.padEnd(20) + 'Nullable'.padEnd(12) + 'Default');
    console.log('='.repeat(80));
    
    columns.rows.forEach(col => {
      const colName = col.column_name.padEnd(30);
      const dataType = (col.data_type + (col.character_maximum_length ? `(${col.character_maximum_length})` : '')).padEnd(20);
      const nullable = col.is_nullable.padEnd(12);
      const defaultVal = (col.column_default || '').substring(0, 20);
      console.log(`${colName}${dataType}${nullable}${defaultVal}`);
    });
    
    console.log('\n📊 Total Columns:', columns.rows.length);
    
    // Check for required fields
    console.log('\n🔍 Checking Required Fields:\n');
    
    const requiredFields = [
      'firstname',
      'lastname', 
      'email',
      'mobile_number',
      'address_line1',
      'address_line2',
      'city',
      'state',
      'zip',
      'country',
      'date_of_birth',
      'anniversary_date',
      'source',
      'organization_id',
      'user_id'
    ];
    
    const existingColumns = columns.rows.map(c => c.column_name.toLowerCase());
    
    requiredFields.forEach(field => {
      const exists = existingColumns.includes(field.toLowerCase());
      console.log(`${exists ? '✅' : '❌'} ${field}`);
    });
    
    // Check for indexes
    console.log('\n📑 Checking Indexes:\n');
    
    const indexQuery = `
      SELECT 
        indexname,
        indexdef
      FROM pg_indexes
      WHERE tablename = 'customers'
      AND (schemaname = 'app' OR schemaname = 'public')
      ORDER BY indexname;
    `;
    
    const indexes = await pool.query(indexQuery);
    
    if (indexes.rows.length > 0) {
      indexes.rows.forEach(idx => {
        console.log(`✅ ${idx.indexname}`);
      });
    } else {
      console.log('⚠️  No indexes found');
    }
    
    // Check for constraints
    console.log('\n🔒 Checking Constraints:\n');
    
    const constraintQuery = `
      SELECT 
        conname,
        contype,
        pg_get_constraintdef(oid) as definition
      FROM pg_constraint
      WHERE conrelid = (
        SELECT oid FROM pg_class 
        WHERE relname = 'customers' 
        AND relnamespace = (
          SELECT oid FROM pg_namespace 
          WHERE nspname IN ('app', 'public')
        )
      )
      ORDER BY conname;
    `;
    
    const constraints = await pool.query(constraintQuery);
    
    if (constraints.rows.length > 0) {
      constraints.rows.forEach(con => {
        const type = {
          'p': 'PRIMARY KEY',
          'f': 'FOREIGN KEY',
          'u': 'UNIQUE',
          'c': 'CHECK'
        }[con.contype] || con.contype;
        console.log(`✅ ${con.conname} (${type})`);
      });
    } else {
      console.log('⚠️  No constraints found');
    }
    
    // Count customers
    console.log('\n📊 Customer Count:\n');
    
    const countQuery = `
      SELECT COUNT(*) as total
      FROM ${tableCheck.rows[0].exists ? 'app.customers' : 'public.customers'};
    `;
    
    const count = await pool.query(countQuery);
    console.log(`Total Customers: ${count.rows[0].total}`);
    
    console.log('\n✅ Schema check complete!');
    
  } catch (error) {
    console.error('❌ Error checking schema:', error.message);
    console.error(error);
  } finally {
    await pool.end();
  }
}

checkCustomerSchema();
