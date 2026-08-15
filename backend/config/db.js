// backend/config/db.js
const mysql = require('mysql2/promise');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from root or local .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

// Create MySQL database connection pool using mysql2/promise
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'school_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

/**
 * Helper function to test database connectivity
 * Returns pool connection status
 */
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('MySQL database connected successfully');
    connection.release();

    // Create generated_tests table if not exists
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS generated_tests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        school_id INT NOT NULL,
        created_by INT NOT NULL,
        title VARCHAR(255),
        subject VARCHAR(100),
        class_name VARCHAR(50),
        topic VARCHAR(255),
        difficulty VARCHAR(20),
        total_marks INT,
        language VARCHAR(20),
        test_content LONGTEXT,
        mode ENUM('auto','content') DEFAULT 'auto',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
    await pool.query(createTableSQL);
    console.log('generated_tests table verified/created successfully');
  } catch (error) {
    console.error('MySQL database connection failed:', error.message);
  }
};

testConnection();

module.exports = pool;
