// File: backend/routes/reportRoutes.js

const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Reports & Analytics Module
 */
const configureReportRoutes = async () => {
  try {
    // Authenticate JWT token for all report endpoints
    router.use(verifyToken);

    // GET /api/v1/reports/students - Student demographic report
    router.get(
      '/students',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      reportController.getStudentReport
    );

    // GET /api/v1/reports/attendance - Attendance summary report
    router.get(
      '/attendance',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      reportController.getAttendanceReport
    );

    // GET /api/v1/reports/fees - Financial collection report
    router.get(
      '/fees',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      reportController.getFeeReport
    );

    // GET /api/v1/reports/exams - Examination results report
    router.get(
      '/exams',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      reportController.getExamReport
    );

    // GET /api/v1/reports/staff - Staff & HR payroll report
    router.get(
      '/staff',
      checkRole('super_admin', 'admin', 'principal', 'accountant'),
      reportController.getStaffReport
    );

    // GET /api/v1/reports/summary - Overall dashboard metrics summary
    router.get(
      '/summary',
      checkRole('super_admin', 'admin', 'principal', 'accountant', 'teacher'),
      reportController.getDashboardSummary
    );

  } catch (error) {
    console.error('Error configuring report routes:', error.message);
  }
};

configureReportRoutes();

module.exports = router;
