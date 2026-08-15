// File: backend/routes/admissionRoutes.js

const express = require('express');
const router = express.Router();
const admissionController = require('../controllers/admissionController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure router middleware and endpoints for Admissions Module
 */
const configureAdmissionRoutes = async () => {
  try {
    // Apply JWT token authentication middleware to all admission routes
    router.use(verifyToken);

    // POST /api/v1/admissions - Create new admission (admin, principal, super_admin)
    router.post(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      admissionController.createAdmission
    );

    // GET /api/v1/admissions - Get paginated admissions (admin, principal, super_admin)
    router.get(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      admissionController.getAllAdmissions
    );

    // GET /api/v1/admissions/:id - Get single admission details (admin, principal, super_admin)
    router.get(
      '/:id',
      checkRole('super_admin', 'admin', 'principal'),
      admissionController.getAdmissionById
    );

    // PUT /api/v1/admissions/:id/status - Update admission status (principal, admin, super_admin)
    router.put(
      '/:id/status',
      checkRole('super_admin', 'admin', 'principal'),
      admissionController.updateAdmissionStatus
    );

    // DELETE /api/v1/admissions/:id - Soft delete admission (super_admin)
    router.delete(
      '/:id',
      checkRole('super_admin'),
      admissionController.deleteAdmission
    );
  } catch (error) {
    console.error('Error configuring admission routes:', error.message);
  }
};

configureAdmissionRoutes();

module.exports = router;
