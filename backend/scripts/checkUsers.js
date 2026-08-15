// backend/scripts/checkUsers.js
const pool = require('../config/db');
const bcrypt = require('bcryptjs');

const seedUsers = async () => {
  try {
    const [rows] = await pool.query('SELECT id, name, email, role FROM users');
    console.log('CURRENT_USERS:', JSON.stringify(rows));

    // Check if principal exists
    const [principal] = await pool.query("SELECT id FROM users WHERE role = 'principal' OR email = 'principal@school.com'");
    if (principal.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const pass = await bcrypt.hash('admin123', salt);
      await pool.query(
        "INSERT INTO users (school_id, name, email, password, role) VALUES (1, 'Dr. Arthur Pendelton', 'principal@school.com', ?, 'principal')",
        [pass]
      );
      console.log('CREATED_PRINCIPAL: principal@school.com / admin123');
    }

    // Check if admin exists
    const [admin] = await pool.query("SELECT id FROM users WHERE role = 'admin' OR email = 'admin@school.com'");
    if (admin.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const pass = await bcrypt.hash('admin123', salt);
      await pool.query(
        "INSERT INTO users (school_id, name, email, password, role) VALUES (1, 'System Admin', 'admin@school.com', ?, 'admin')",
        [pass]
      );
      console.log('CREATED_ADMIN: admin@school.com / admin123');
    }
  } catch (err) {
    console.error('SEED_ERROR:', err.message);
  } finally {
    process.exit();
  }
};

seedUsers();
