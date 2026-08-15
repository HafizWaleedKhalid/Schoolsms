// File: backend/routes/parentRoutes.js

const express = require('express');
const router = express.Router();
const parentController = require('../controllers/parentController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Parent Portal Module
 */
const configureParentRoutes = async () => {
  try {
    // Authenticate JWT token for all parent portal endpoints
    router.use(verifyToken);

    // GET /api/v1/parent/child - Get child student profile (parent, student, admin, principal, super_admin)
    router.get(
      '/child',
      checkRole('super_admin', 'admin', 'principal', 'parent', 'student'),
      parentController.getMyChild
    );

    // GET /api/v1/parent/attendance - Get child monthly attendance records
    router.get(
      '/attendance',
      checkRole('super_admin', 'admin', 'principal', 'parent', 'student'),
      parentController.getChildAttendance
    );

    // GET /api/v1/parent/fees - Get child fee collection history
    router.get(
      '/fees',
      checkRole('super_admin', 'admin', 'principal', 'parent', 'student'),
      parentController.getChildFees
    );

    // GET /api/v1/parent/results - Get child exam results
    router.get(
      '/results',
      checkRole('super_admin', 'admin', 'principal', 'parent', 'student'),
      parentController.getChildResults
    );

    // GET /api/v1/parent/exams - Get upcoming exams for child class
    router.get(
      '/exams',
      checkRole('super_admin', 'admin', 'principal', 'parent', 'student'),
      parentController.getChildExams
    );

    // GET /api/v1/parent/notices - Get school notices feed
    router.get(
      '/notices',
      checkRole('super_admin', 'admin', 'principal', 'parent', 'student'),
      parentController.getNotices
    );

  } catch (error) {
    console.error('Error configuring parent routes:', error.message);
  }
};

configureParentRoutes();

module.exports = router;
