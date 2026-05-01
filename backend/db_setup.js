const fs = require('fs');
const path = require('path');
const pool = require('./config/db');

async function setup() {
  try {
    console.log('📖 Reading schema.sql...');
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    
    // Split schema into individual queries
    // Simple split by ; followed by newline
    const queries = schema.split(/;\s*$/m).filter(q => q.trim() !== '');

    console.log(`🚀 Executing ${queries.length} queries...`);
    for (let query of queries) {
      await pool.query(query);
    }
    
    console.log('✅ Database schema applied successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error applying schema:', err.message);
    process.exit(1);
  }
}

setup();
