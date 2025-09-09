import { pool } from '../src/db/pg';

async function run() {
  console.log('Starting minimal seed...');
  
  try {
    // 1. Insert default roles
    console.log('Inserting default roles...');
    await pool.query(`
      INSERT INTO app.roles (name, display_name, description, permissions, is_system) VALUES
      ('admin', 'Administrator', 'Full system access', '["*"]', true),
      ('manager', 'Manager', 'Organization management access', '["org:manage", "users:manage", "analytics:view"]', true),
      ('customer', 'Customer', 'Basic customer access', '["profile:view", "profile:edit"]', true),
      ('anon', 'Anonymous', 'Anonymous user access', '["public:view"]', true)
      ON CONFLICT (name) DO NOTHING
    `);

    // 2. Insert default event types
    console.log('Inserting default event types...');
    await pool.query(`
      INSERT INTO app.event_types (name, display_name, description, category, is_system) VALUES
      ('purchase', 'Purchase', 'Customer purchase event', 'transaction', true),
      ('referral', 'Referral', 'Customer referral event', 'engagement', true),
      ('feedback', 'Feedback', 'Customer feedback event', 'engagement', true),
      ('qr_scan', 'QR Code Scan', 'QR code or NFC tag scan', 'interaction', true),
      ('page_view', 'Page View', 'Website page view', 'interaction', true),
      ('signup', 'Sign Up', 'User registration', 'user', true),
      ('login', 'Login', 'User login', 'user', true)
      ON CONFLICT (name) DO NOTHING
    `);

    // 3. Insert demo organization
    console.log('Creating demo organization...');
    const orgResult = await pool.query(`
      INSERT INTO app.organizations (name, is_demo, settings) VALUES
      ('Biz365 Demo Organization', true, '{"theme": "default", "features": ["nfc", "analytics", "customers"]}')
      ON CONFLICT DO NOTHING
      RETURNING id
    `);
    
    let orgId = orgResult.rows[0]?.id;
    if (!orgId) {
      // Get existing demo org if it already exists
      const existingOrg = await pool.query('SELECT id FROM app.organizations WHERE name = $1', ['Biz365 Demo Organization']);
      orgId = existingOrg.rows[0]?.id;
    }

    if (orgId) {
      // 4. Insert demo store
      console.log('Creating demo store...');
      await pool.query(`
        INSERT INTO app.stores (organization_id, name, timezone, locale, currency, is_demo, settings) VALUES
        ($1, 'Demo Store', 'America/New_York', 'en-US', 'USD', true, '{"address": "123 Demo St, Demo City, DC 12345"}')
        ON CONFLICT DO NOTHING
      `, [orgId]);

      // 5. Insert demo users
      console.log('Creating demo users...');
      const adminRole = await pool.query('SELECT id FROM app.roles WHERE name = $1', ['admin']);
      const managerRole = await pool.query('SELECT id FROM app.roles WHERE name = $1', ['manager']);
      
      if (adminRole.rows[0] && managerRole.rows[0]) {
        // Demo admin user
        await pool.query(`
          INSERT INTO app.users (email, first_name, last_name, is_active) VALUES
          ('admin@biz365.demo', 'Demo', 'Admin', true)
          ON CONFLICT (lower(email)) WHERE deleted_at IS NULL DO NOTHING
        `);
        
        const adminUser = await pool.query('SELECT id FROM app.users WHERE email = $1', ['admin@biz365.demo']);
        if (adminUser.rows[0]) {
          await pool.query(`
            INSERT INTO app.user_roles (user_id, role_id, organization_id) VALUES
            ($1, $2, $3)
            ON CONFLICT (user_id, role_id, organization_id) DO NOTHING
          `, [adminUser.rows[0].id, adminRole.rows[0].id, orgId]);
        }

        // Demo manager user
        await pool.query(`
          INSERT INTO app.users (email, first_name, last_name, is_active) VALUES
          ('manager@biz365.demo', 'Demo', 'Manager', true)
          ON CONFLICT (lower(email)) WHERE deleted_at IS NULL DO NOTHING
        `);
        
        const managerUser = await pool.query('SELECT id FROM app.users WHERE email = $1', ['manager@biz365.demo']);
        if (managerUser.rows[0]) {
          await pool.query(`
            INSERT INTO app.user_roles (user_id, role_id, organization_id) VALUES
            ($1, $2, $3)
            ON CONFLICT (user_id, role_id, organization_id) DO NOTHING
          `, [managerUser.rows[0].id, managerRole.rows[0].id, orgId]);
        }
      }

      // 6. Insert demo customers
      console.log('Creating demo customers...');
      await pool.query(`
        INSERT INTO app.customers (organization_id, email, phone, first_name, last_name, company, metadata) VALUES
        ($1, 'john.doe@example.com', '+1-555-0101', 'John', 'Doe', 'Acme Corp', '{"source": "demo", "notes": "Demo customer"}'),
        ($1, 'jane.smith@example.com', '+1-555-0102', 'Jane', 'Smith', 'Tech Inc', '{"source": "demo", "notes": "Demo customer"}'),
        ($1, 'bob.wilson@example.com', '+1-555-0103', 'Bob', 'Wilson', 'Widgets LLC', '{"source": "demo", "notes": "Demo customer"}')
        ON CONFLICT (organization_id, email) WHERE deleted_at IS NULL DO NOTHING
      `, [orgId]);

      // 7. Insert demo NFC tags
      console.log('Creating demo NFC tags...');
      await pool.query(`
        INSERT INTO app.nfc_tags (organization_id, uid, bizcode, title, description, redirect_url, is_active, printed) VALUES
        ($1, 'DEMO001', 'BC001', 'Welcome Tag', 'Welcome to our store!', 'https://biz365.demo/welcome', true, true),
        ($1, 'DEMO002', 'BC002', 'Product Info', 'Learn about our products', 'https://biz365.demo/products', true, true),
        ($1, 'DEMO003', 'BC003', 'Contact Us', 'Get in touch with us', 'https://biz365.demo/contact', true, true)
        ON CONFLICT (uid) DO NOTHING
      `, [orgId]);

      console.log('Demo organization created with ID:', orgId);
    }

    console.log('Minimal seed completed successfully!');
  } catch (error) {
    console.error('Seed error:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

run().catch(e => { 
  console.error('Seed failed:', e); 
  process.exit(1); 
});
