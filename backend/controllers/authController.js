// backend/controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

/**
 * Handle user login authentication
 * @param {Object} req - Express request object containing email, password, school_id
 * @param {Object} res - Express response object
 */
const login = async (req, res) => {
  try {
    const { email, password, school_id } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
        data: null
      });
    }

    let query = `
      SELECT u.id, u.name, u.email, u.password, u.role, u.school_id, s.name AS school_name
      FROM users u
      LEFT JOIN schools s ON u.school_id = s.id
      WHERE u.email = ?
    `;
    const params = [email];
    if (school_id) {
      query += ` AND u.school_id = ?`;
      params.push(school_id);
    }
    query += ` LIMIT 1`;

    const [rows] = await pool.query(query, params);

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        data: null
      });
    }

    const user = rows[0];

    // Verify bcrypt password hash
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        data: null
      });
    }

    // Update last_login timestamp in database
    await pool.query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]).catch((err) => {
      console.error('Error updating last_login timestamp:', err.message);
    });

    // Generate JWT token with secret and expiration from environment variables
    const secret = process.env.JWT_SECRET || 'school_ms_secret_waleed_2025';
    const expiresIn = process.env.JWT_EXPIRES || '7d';

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        school_id: user.school_id
      },
      secret,
      { expiresIn }
    );

    // Prepare user object without returning password field
    const userProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      school_id: user.school_id
    };

    const schoolInfo = {
      id: user.school_id,
      name: user.school_name || process.env.SCHOOL_NAME || 'Demo School'
    };

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        role: user.role,
        user: userProfile,
        school: schoolInfo
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Login failed due to server error',
      data: null
    });
  }
};

/**
 * Get current logged in user details
 * @param {Object} req - Express request object containing req.user
 * @param {Object} res - Express response object
 */
const getMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const schoolId = req.user.school_id;

    // Fetch user details from database filtering by user id AND school_id
    const query = `
      SELECT u.id, u.name, u.email, u.role, u.school_id, s.name AS school_name
      FROM users u
      LEFT JOIN schools s ON u.school_id = s.id
      WHERE u.id = ? AND u.school_id = ?
      LIMIT 1
    `;
    const [rows] = await pool.query(query, [userId, schoolId]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
        data: null
      });
    }

    const currentUser = rows[0];

    return res.status(200).json({
      success: true,
      message: 'User profile retrieved successfully',
      data: currentUser
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve user profile',
      data: null
    });
  }
};

/**
 * Handle user logout request
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const logout = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
      data: null
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Logout failed',
      data: null
    });
  }
};

/**
 * Register a new user account (Admin, Principal, Teacher, Accountant, Parent, etc.)
 */
const register = async (req, res) => {
  try {
    const { name, email, password, role = 'principal', school_id = 1 } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
        data: null
      });
    }

    const targetSchoolId = school_id || 1;

    // Check if user already exists
    const [existing] = await pool.query(
      `SELECT id FROM users WHERE email = ? AND school_id = ?`,
      [email, targetSchoolId]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists',
        data: null
      });
    }

    // Hash password with bcrypt
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Insert new user into database
    const [result] = await pool.query(
      `INSERT INTO users (school_id, name, email, password, role) VALUES (?, ?, ?, ?, ?)`,
      [targetSchoolId, name.trim(), email.trim().toLowerCase(), hashedPassword, role.trim().toLowerCase()]
    );

    return res.status(201).json({
      success: true,
      message: `User '${name}' registered successfully as ${role}`,
      data: {
        id: result.insertId,
        name,
        email,
        role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to register user',
      data: null
    });
  }
};

module.exports = {
  login,
  register,
  getMe,
  logout
};
