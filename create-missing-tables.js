const { Pool } = require('pg');

async function createMissingTables() {
  console.log('🔧 Creating missing QR code tables...');
  
  const pool = new Pool({
    user: 'biz365_user',
    host: '89.117.75.191', 
    database: 'postgres',
    password: 'asdfghjkl',
    port: 5432
  });
  
  try {
    const client = await pool.connect();
    
    // Create qr_scans table
    console.log('📋 Creating qr_scans table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS app.qr_scans (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          qr_code_id UUID NOT NULL REFERENCES app.qr_codes(id) ON DELETE CASCADE,
          organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
          customer_id UUID REFERENCES app.customers(id) ON DELETE SET NULL,
          scan_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          scan_ip VARCHAR(45),
          device_info JSONB,
          location_data JSONB,
          is_unique_scan BOOLEAN DEFAULT TRUE,
          is_redeemed BOOLEAN DEFAULT FALSE,
          redemption_id UUID,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ qr_scans table created');
    
    // Create qr_redemptions table  
    console.log('📋 Creating qr_redemptions table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS app.qr_redemptions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          scan_id UUID REFERENCES app.qr_scans(id) ON DELETE SET NULL,
          qr_code_id UUID NOT NULL REFERENCES app.qr_codes(id) ON DELETE CASCADE,
          organization_id UUID NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
          customer_id UUID REFERENCES app.customers(id) ON DELETE SET NULL,
          customer_email VARCHAR(255),
          reward_type VARCHAR(50) NOT NULL,
          reward_value DECIMAL(10,2),
          reward_item VARCHAR(255),
          redemption_code VARCHAR(255) UNIQUE,
          redemption_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          status VARCHAR(50) DEFAULT 'completed' NOT NULL,
          metadata JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ qr_redemptions table created');
    
    // Update qr_scans to reference qr_redemptions
    console.log('🔗 Adding foreign key reference...');
    try {
      await client.query(`
        ALTER TABLE app.qr_scans 
        ADD CONSTRAINT fk_qr_scans_redemption_id 
        FOREIGN KEY (redemption_id) REFERENCES app.qr_redemptions(id) ON DELETE SET NULL
      `);
      console.log('✅ Foreign key reference added');
    } catch (error) {
      if (error.message.includes('already exists')) {
        console.log('✅ Foreign key reference already exists');
      } else {
        throw error;
      }
    }
    
    client.release();
    console.log('🎉 All QR code tables created successfully!');
    
    // Verify tables exist
    console.log('\n🔍 Verifying tables...');
    const verifyClient = await pool.connect();
    const tables = ['qr_scans', 'qr_redemptions'];
    
    for (const table of tables) {
      const result = await verifyClient.query(`
        SELECT COUNT(*) as count FROM app.${table} LIMIT 1
      `);
      console.log(`✅ Table '${table}' verified (${result.rows[0].count} rows)`);
    }
    
    verifyClient.release();
    
  } catch (error) {
    console.error('❌ Error creating tables:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

createMissingTables().catch(console.error);
