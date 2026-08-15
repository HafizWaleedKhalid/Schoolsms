// File: backend/routes/attendanceRoutes.js

const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Attendance Module
 */
const configureAttendanceRoutes = async () => {
  try {
    // Verify JWT token for all attendance endpoints
    router.use(verifyToken);

    // POST /api/v1/attendance - Bulk mark attendance for class (teacher, admin, principal, super_admin)
    router.post(
      '/',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      attendanceController.markAttendance
    );

    // GET /api/v1/attendance/class/:classId - Get class roster with attendance for date (teacher, admin, principal, super_admin)
    router.get(
      '/class/:classId',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      attendanceController.getAttendanceByClass
    );

    // GET /api/v1/attendance/student/:studentId - Get student attendance history (teacher, admin, principal, parent, student, super_admin)
    router.get(
      '/student/:studentId',
      checkRole('super_admin', 'admin', 'principal', 'teacher', 'parent', 'student'),
      attendanceController.getStudentAttendance
    );

    // GET /api/v1/attendance/summary - Get overall attendance summary and breakdown (admin, principal, super_admin)
    router.get(
      '/summary',
      checkRole('super_admin', 'admin', 'principal'),
      attendanceController.getAttendanceSummary
    );

    // POST /api/v1/attendance/leave - Submit student leave request (admin, parent, principal, super_admin)
    router.post(
      '/leave',
      checkRole('super_admin', 'admin', 'principal', 'parent'),
      attendanceController.markLeaveRequest
    );

    // PUT /api/v1/attendance/leave/:id - Approve/reject leave request (admin, principal, super_admin)
    router.put(
      '/leave/:id',
      checkRole('super_admin', 'admin', 'principal'),
      attendanceController.updateLeaveStatus
    );
  } catch (error) {
    console.error('Error configuring attendance routes:', error.message);
  }
};

configureAttendanceRoutes();

module.exports = router;
