// backend/middleware/auth.js
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

/**
 * Middleware to verify JWT token from Authorization header
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required in Authorization header',
        data: null
      });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'school_ms_secret_waleed_2025';

    const decoded = jwt.verify(token, secret);

    // Instant Revocation: Verify user still exists in database and is active
    if (decoded && decoded.id) {
      const [rows] = await pool.query(
        'SELECT id, is_active FROM users WHERE id = ?',
        [decoded.id]
      );

      if (rows.length === 0 || !rows[0].is_active) {
        return res.status(401).json({
          success: false,
          message: 'Account has been deleted or deactivated',
          data: null
        });
      }
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
      data: null
    });
  }
};

/**
 * Middleware factory to authorize user based on allowed roles
 * @param {...string} allowedRoles - List of allowed roles for route access
 * @returns {Function} Express middleware function
 */
const checkRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.role) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized access',
          data: null
        });
      }

      const rolesList = allowedRoles.flat();
      if (!rolesList.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: Insufficient permissions',
          data: null
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message || 'Role check error',
        data: null
      });
    }
  };
};

module.exports = {
  verifyToken,
  checkRole
};
