// File: backend/routes/idCardRoutes.js

const express = require('express');
const router = express.Router();
const idCardController = require('../controllers/idCardController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Student ID Card Generator Module
 */
const configureIDCardRoutes = async () => {
  try {
    // Verify JWT authentication for all ID card endpoints
    router.use(verifyToken);

    // GET /api/v1/idcards/class/:classId - Bulk ID cards for a class or all classes
    router.get(
      '/class/:classId',
      checkRole('super_admin', 'admin', 'principal'),
      idCardController.generateBulkIDCards
    );

    // GET /api/v1/idcards/:studentId - Single ID card data
    router.get(
      '/:studentId',
      checkRole('super_admin', 'admin', 'principal'),
      idCardController.generateIDCard
    );
  } catch (error) {
    console.error('Error configuring ID card routes:', error.message);
  }
};

configureIDCardRoutes();

module.exports = router;
