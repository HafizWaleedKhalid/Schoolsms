// File: backend/routes/studentRoutes.js

const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Student Management Module
 */
const configureStudentRoutes = async () => {
  try {
    // Verify JWT token for all student endpoints
    router.use(verifyToken);

    // POST /api/v1/students - Register new student (admin, principal, super_admin)
    router.post(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.createStudent
    );

    // GET /api/v1/students - Retrieve student directory (admin, principal, teacher, super_admin)
    router.get(
      '/',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      studentController.getAllStudents
    );

    // GET /api/v1/students/:id - Get single student profile (admin, principal, teacher, super_admin)
    router.get(
      '/:id',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      studentController.getStudentById
    );

    // PUT /api/v1/students/:id - Update student details (admin, principal, super_admin)
    router.put(
      '/:id',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.updateStudent
    );

    // DELETE /api/v1/students/:id - Soft delete student record (super_admin)
    router.delete(
      '/:id',
      checkRole('super_admin'),
      studentController.deleteStudent
    );

    // POST /api/v1/students/:id/promote - Promote student to new class (principal, super_admin, admin)
    router.post(
      '/:id/promote',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.promoteStudent
    );

    // POST /api/v1/students/:id/transfer - Mark student as transferred (principal, super_admin, admin)
    router.post(
      '/:id/transfer',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.transferStudent
    );

    // GET /api/v1/students/:id/receipt - Generate admission receipt payload (admin, principal, super_admin)
    router.get(
      '/:id/receipt',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.generateAdmissionReceipt
    );

    // GET /api/v1/students/:id/tc - Generate Transfer Certificate payload (admin, principal, super_admin)
    router.get(
      '/:id/tc',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.generateTC
    );

    // POST /api/v1/students/:id/photo - Upload student photo (admin, principal, super_admin)
    router.post(
      '/:id/photo',
      checkRole('super_admin', 'admin', 'principal'),
      studentController.uploadStudentPhoto
    );
  } catch (error) {
    console.error('Error configuring student routes:', error.message);
  }
};

configureStudentRoutes();

module.exports = router;
