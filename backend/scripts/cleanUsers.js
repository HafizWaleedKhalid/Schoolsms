const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const pool = require('../config/db');

async function cleanNonSuperAdminUsers() {
  try {
    const [res] = await pool.query("DELETE FROM users WHERE role != 'super_admin'");
    console.log(`CLEANUP_SUCCESS: Removed ${res.affectedRows} user(s).`);
    process.exit(0);
  } catch (err) {
    console.error('CLEANUP_ERROR:', err);
    process.exit(1);
  }
}

cleanNonSuperAdminUsers();
