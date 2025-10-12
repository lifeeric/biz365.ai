const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'production.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function checkOAuthErrorsTable() {
  try {
    console.log('🔍 Checking oauth_errors table structure...\n');

    // Check if table exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'oauth_errors'
      );
    `);

    if (!tableExists.rows[0].exists) {
      console.log('❌ oauth_errors table does not exist');
      return;
    }

    console.log('✅ oauth_errors table exists\n');

    // Get table structure
    const columns = await pool.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name = 'oauth_errors'
      ORDER BY ordinal_position
    `);

    console.log('📋 Table Structure:');
    columns.rows.forEach((col, idx) => {
      const nullable = col.is_nullable === 'YES' ? '(nullable)' : '(NOT NULL)';
      console.log(`   ${idx + 1}. ${col.column_name} - ${col.data_type} ${nullable}`);
    });

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check for recent errors
    const recentErrors = await pool.query(`
      SELECT 
        id,
        correlation_id,
        error_type,
        error_message,
        session_id,
        user_agent,
        request_path,
        additional_data,
        created_at
      FROM app.oauth_errors
      WHERE created_at > NOW() - INTERVAL '24 hours'
      ORDER BY created_at DESC
      LIMIT 10
    `);

    console.log('🚨 Recent OAuth Errors:');
    if (recentErrors.rows.length > 0) {
      recentErrors.rows.forEach((error, idx) => {
        console.log(`\n   ${idx + 1}. ${error.error_type}`);
        console.log(`      Message: ${error.error_message}`);
        console.log(`      Session ID: ${error.session_id || 'None'}`);
        console.log(`      Request Path: ${error.request_path || 'None'}`);
        console.log(`      Time: ${error.created_at}`);
        if (error.additional_data) {
          console.log(`      Additional Data: ${JSON.stringify(error.additional_data)}`);
        }
      });
    } else {
      console.log('   ✅ No OAuth errors in the last 24 hours');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check environment variables that might be missing
    console.log('🔧 Environment Variable Issues:');
    const envIssues = [];

    if (!process.env.OAUTH_GOOGLE_REDIRECT_URI) {
      envIssues.push('OAUTH_GOOGLE_REDIRECT_URI is undefined');
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      envIssues.push('GOOGLE_CLIENT_ID is missing');
    }

    if (!process.env.GOOGLE_CLIENT_SECRET) {
      envIssues.push('GOOGLE_CLIENT_SECRET is missing');
    }

    if (envIssues.length > 0) {
      console.log('   ❌ Found issues:');
      envIssues.forEach(issue => console.log(`      - ${issue}`));
    } else {
      console.log('   ✅ All required environment variables are set');
    }

    console.log('\n✅ Table check completed!\n');

  } catch (error) {
    console.error('❌ Error checking table:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

checkOAuthErrorsTable();
