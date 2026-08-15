// backend/middleware/auditLog.js
const pool = require('../config/db');

/**
 * Extract target module name from endpoint request URL
 * @param {string} url - Request URL path
 * @returns {string} Extracted module name
 */
const extractModuleName = (url) => {
  try {
    const parts = url.split('/').filter(Boolean);
    // Standard URL format: /api/v1/:module/...
    if (parts.length >= 3 && parts[0] === 'api' && parts[1] === 'v1') {
      return parts[2];
    }
    return parts[0] || 'system';
  } catch (error) {
    return 'system';
  }
};

/**
 * Audit log middleware to track data modifying actions (POST, PUT, DELETE, PATCH)
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const auditLog = async (req, res, next) => {
  try {
    const targetMethods = ['POST', 'PUT', 'DELETE', 'PATCH'];

    if (targetMethods.includes(req.method)) {
      res.on('finish', async () => {
        try {
          // Log only successful or completed actions (status < 400)
          if (res.statusCode < 400) {
            const userId = req.user ? (req.user.id || req.user.user_id) : null;
            const schoolId = req.user ? req.user.school_id : (req.body ? req.body.school_id : null);
            const action = `${req.method} ${req.originalUrl}`;
            const moduleName = extractModuleName(req.originalUrl);
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

            if (schoolId) {
              const query = `
                INSERT INTO audit_logs (user_id, school_id, action, module, ip)
                VALUES (?, ?, ?, ?, ?)
              `;
              await pool.query(query, [userId, schoolId, action, moduleName, clientIp]);
            }
          }
        } catch (dbError) {
          console.error('Failed to save audit log:', dbError.message);
        }
      });
    }

    next();
  } catch (error) {
    // Audit log error should not block request cycle
    next();
  }
};

module.exports = auditLog;
