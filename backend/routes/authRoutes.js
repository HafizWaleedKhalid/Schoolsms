// backend/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');
const auditLog = require('../middleware/auditLog');

/**
 * Configure authentication routes for API v1
 */
const configureAuthRoutes = async () => {
  try {
    // Attach audit logging to authentication endpoints for modification tracking
    router.use(auditLog);

    // POST /api/v1/auth/login (Public endpoint)
    router.post('/login', authController.login);

    // POST /api/v1/auth/register (User registration endpoint)
    router.post('/register', authController.register);

    // GET /api/v1/auth/me (Protected endpoint)
    router.get('/me', verifyToken, authController.getMe);

    // POST /api/v1/auth/logout (Protected endpoint)
    router.post('/logout', verifyToken, authController.logout);
  } catch (error) {
    console.error('Error configuring auth routes:', error.message);
  }
};

configureAuthRoutes();

module.exports = router;
