// File: backend/routes/staffRoutes.js

const express = require('express');
const router = express.Router();
const staffController = require('../controllers/staffController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Staff & HR Module
 */
const configureStaffRoutes = async () => {
  try {
    // Authenticate JWT token for all staff endpoints
    router.use(verifyToken);

    // Leaves endpoints (placed before parameterized :id routes)
    // GET /api/v1/staff/leaves - Get staff leave requests (admin, principal)
    router.get(
      '/leaves',
      checkRole('super_admin', 'admin', 'principal'),
      staffController.getLeaves
    );

    // POST /api/v1/staff/leaves - Submit leave application (admin, principal)
    router.post(
      '/leaves',
      checkRole('super_admin', 'admin', 'principal'),
      staffController.createLeave
    );

    // PUT /api/v1/staff/leaves/:id - Approve or reject leave request (principal)
    router.put(
      '/leaves/:id',
      checkRole('super_admin', 'admin', 'principal'),
      staffController.updateLeaveStatus
    );

    // PUT /api/v1/staff/leaves/:id/status - Approve or reject leave request (principal)
    router.put(
      '/leaves/:id/status',
      checkRole('super_admin', 'admin', 'principal'),
      staffController.updateLeaveStatus
    );

    // Payroll endpoints
    // GET /api/v1/staff/payroll - Get monthly payroll list (admin, accountant)
    router.get(
      '/payroll',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      staffController.getPayroll
    );

    // POST /api/v1/staff/payroll - Generate monthly payroll entry (admin, principal, accountant)
    router.post(
      '/payroll',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      staffController.generatePayroll
    );

    // GET /api/v1/staff/payroll/:staffId/slip - Generate salary slip (admin, accountant)
    router.get(
      '/payroll/:staffId/slip',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      staffController.generateSalarySlip
    );

    // Core Staff CRUD endpoints
    // POST /api/v1/staff - Create new staff member (admin, principal)
    router.post(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      staffController.createStaff
    );

    // GET /api/v1/staff - Get paginated staff list (admin, principal)
    router.get(
      '/',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      staffController.getAllStaff
    );

    // GET /api/v1/staff/:id - Get single staff details (admin, principal)
    router.get(
      '/:id',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      staffController.getStaffById
    );

    // PUT /api/v1/staff/:id - Update staff details (admin, principal)
    router.put(
      '/:id',
      checkRole('super_admin', 'admin', 'principal'),
      staffController.updateStaff
    );

    // DELETE /api/v1/staff/:id - Soft delete staff record (super_admin)
    router.delete(
      '/:id',
      checkRole('super_admin'),
      staffController.deleteStaff
    );

  } catch (error) {
    console.error('Error configuring staff routes:', error.message);
  }
};

configureStaffRoutes();

module.exports = router;
