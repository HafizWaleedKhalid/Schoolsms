// backend/scripts/checkSchoolRow.js
const pool = require('../config/db');

const check = async () => {
  try {
    const [rows] = await pool.query('SELECT id, name, logo, stamp, principal_signature, primary_color, secondary_color FROM schools');
    console.log('SCHOOL_ROW:', JSON.stringify(rows));
  } catch (err) {
    console.error('ERROR:', err.message);
  } finally {
    process.exit();
  }
};

check();
