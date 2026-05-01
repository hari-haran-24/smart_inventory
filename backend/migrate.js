const pool = require('./config/db');
async function run() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      log_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      user_name VARCHAR(255),
      action VARCHAR(255),
      details TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('Created audit_logs table');
  process.exit(0);
}
run();
