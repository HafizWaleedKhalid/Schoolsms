// File: backend/routes/feeRoutes.js

const express = require('express');
const router = express.Router();
const feeController = require('../controllers/feeController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Fee Management Module
 */
const configureFeeRoutes = async () => {
  try {
    // Verify JWT token for all fee endpoints
    router.use(verifyToken);

    // POST /api/v1/fees/categories - Create fee category (admin, principal, super_admin)
    router.post(
      '/categories',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.createFeeCategory
    );

    // GET /api/v1/fees/categories - Get active fee categories (admin, principal, super_admin)
    router.get(
      '/categories',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.getFeeCategories
    );

    // POST /api/v1/fees/structures - Create fee structure (admin, principal, super_admin)
    router.post(
      '/structures',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.createFeeStructure
    );

    // GET /api/v1/fees/structures - Get fee structures (admin, principal, super_admin)
    router.get(
      '/structures',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.getFeeStructures
    );

    // PUT /api/v1/fees/structures/:id - Update fee structure entry (admin, principal, super_admin)
    router.put(
      '/structures/:id',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.updateFeeStructure
    );

    // DELETE /api/v1/fees/structures/:id - Delete fee structure entry (admin, principal, super_admin)
    router.delete(
      '/structures/:id',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.deleteFeeStructure
    );

    // POST /api/v1/fees/collect - Collect fee payment (admin, principal, accountant, super_admin)
    router.post(
      '/collect',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      feeController.collectFee
    );

    // GET /api/v1/fees/collections - Get paginated fee collections (admin, accountant, principal, super_admin)
    router.get(
      '/collections',
      checkRole('super_admin', 'admin', 'accountant', 'principal'),
      feeController.getFeeCollection
    );

    // GET /api/v1/fees/student/:studentId - Get student fee payment history (admin, principal, accountant, parent, student, super_admin)
    router.get(
      '/student/:studentId',
      checkRole('super_admin', 'admin', 'principal', 'accountant', 'parent', 'student'),
      feeController.getStudentFee
    );

    // GET /api/v1/fees/defaulters - Get list of fee defaulters (admin, principal, accountant, super_admin)
    router.get(
      '/defaulters',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      feeController.getDefaulters
    );

    // POST /api/v1/fees/concessions - Create fee concession (admin, principal, super_admin)
    router.post(
      '/concessions',
      checkRole('super_admin', 'admin', 'principal'),
      feeController.createConcession
    );

    // GET /api/v1/fees/dashboard - Get fee dashboard financial metrics (admin, principal, accountant, super_admin)
    router.get(
      '/dashboard',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      feeController.getDashboardStats
    );
  } catch (error) {
    console.error('Error configuring fee routes:', error.message);
  }
};

configureFeeRoutes();

module.exports = router;
