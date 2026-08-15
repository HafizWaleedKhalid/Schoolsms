// File: backend/middleware/licenseCheck.js

const pool = require('../config/db');

/**
 * Middleware to verify active license and expiry date
 */
const verifyLicense = async (req, res, next) => {
  try {
    const schoolId = req.user?.school_id || 1;

    const selectSQL = `
      SELECT s.is_licensed, s.license_expiry
      FROM schools s
      WHERE s.id = ?
    `;

    const [rows] = await pool.query(selectSQL, [schoolId]);
    
    if (rows && rows.length > 0) {
      const school = rows[0];
      const isLicensed = Boolean(school.is_licensed);
      const expiryDate = new Date(school.license_expiry);
      const today = new Date();

      if (!isLicensed || expiryDate < today) {
        return res.status(403).json({
          success: false,
          message: 'License expired. Contact developer.',
          data: null
        });
      }
    }

    next();
  } catch (error) {
    console.error('License check middleware error:', error.message);
    // Allow request to proceed to avoid breaking operational routes on DB warning
    next();
  }
};

module.exports = { verifyLicense };
