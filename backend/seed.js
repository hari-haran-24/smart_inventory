const bcrypt = require('bcryptjs');
const pool = require('./config/db');

async function seed() {
  try {
    console.log('🌱 Seeding database...');

    // Create admin user (password: admin123)
    const adminHash = await bcrypt.hash('admin123', 10);
    await pool.query(
      `INSERT IGNORE INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)`,
      ['admin', 'admin@inventory.com', adminHash, 'admin']
    );

    // Create staff user (password: staff123)
    const staffHash = await bcrypt.hash('staff123', 10);
    await pool.query(
      `INSERT IGNORE INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)`,
      ['staff1', 'staff@inventory.com', staffHash, 'staff']
    );

    // Create suppliers
    const suppliers = [
      ['TechParts India', 'Rajesh Kumar', 'rajesh@techparts.in', '9876543210', 'Bangalore, Karnataka', 4.5],
      ['GreenSupply Co', 'Anita Sharma', 'anita@greensupply.com', '9123456789', 'Mumbai, Maharashtra', 4.0],
      ['FastTrack Logistics', 'Vijay Reddy', 'vijay@fasttrack.in', '9988776655', 'Hyderabad, Telangana', 3.8],
      ['Prime Distributors', 'Meera Patel', 'meera@primedist.com', '9112233445', 'Ahmedabad, Gujarat', 4.2],
      ['SafeStock Pvt Ltd', 'Arjun Singh', 'arjun@safestock.in', '9001122334', 'Delhi, NCR', 4.7],
    ];
    for (const s of suppliers) {
      await pool.query(
        `INSERT IGNORE INTO suppliers (name, contact_person, email, phone, address, rating) VALUES (?, ?, ?, ?, ?, ?)`, s
      );
    }

    // Create products — 5 categories × 3 products each = 15 products
    // [name, sku, category, quantity, unit_price, reorder_level, stop_limit, supplier_id]
    const products = [
      // Electronics (3 products)
      ['Wireless Mouse', 'EL-001', 'Electronics', 45, 599.00, 15, 5, 1],
      ['USB-C Hub', 'EL-002', 'Electronics', 12, 1299.00, 15, 5, 1],
      ['Mechanical Keyboard', 'EL-003', 'Electronics', 4, 2499.00, 15, 5, 1],

      // Furniture (3 products)
      ['Office Chair', 'FU-001', 'Furniture', 8, 8999.00, 15, 5, 2],
      ['Standing Desk', 'FU-002', 'Furniture', 3, 15999.00, 15, 5, 2],
      ['Filing Cabinet', 'FU-003', 'Furniture', 20, 4599.00, 15, 5, 2],

      // Stationery (3 products)
      ['A4 Paper Ream', 'ST-001', 'Stationery', 200, 299.00, 15, 5, 3],
      ['Printer Ink Black', 'ST-002', 'Stationery', 5, 899.00, 15, 5, 3],
      ['Whiteboard Marker Set', 'ST-003', 'Stationery', 14, 349.00, 15, 5, 3],

      // Networking (3 products)
      ['Ethernet Cable 5m', 'NW-001', 'Networking', 100, 199.00, 15, 5, 4],
      ['WiFi Router', 'NW-002', 'Networking', 10, 3499.00, 15, 5, 4],
      ['Network Switch 8-Port', 'NW-003', 'Networking', 2, 2199.00, 15, 5, 4],

      // Safety (3 products)
      ['Fire Extinguisher', 'SF-001', 'Safety', 25, 1899.00, 15, 5, 5],
      ['First Aid Kit', 'SF-002', 'Safety', 6, 799.00, 15, 5, 5],
      ['Safety Helmet', 'SF-003', 'Safety', 15, 449.00, 15, 5, 5],
    ];
    for (const p of products) {
      await pool.query(
        `INSERT IGNORE INTO products (name, sku, category, quantity, unit_price, reorder_level, stop_limit, supplier_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, p
      );
    }

    console.log('✅ Seed complete!');
    console.log('📧 Admin login: admin@inventory.com / admin123');
    console.log('📧 Staff login: staff@inventory.com / staff123');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed error:', err);
    process.exit(1);
  }
}

seed();
