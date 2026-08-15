// File: backend/routes/examRoutes.js

const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Exams & Results Module
 */
const configureExamRoutes = async () => {
  try {
    // Authenticate JWT token for all exam endpoints
    router.use(verifyToken);

    // POST /api/v1/exams - Create exam (admin, principal)
    router.post(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      examController.createExam
    );

    // GET /api/v1/exams - Fetch exams list (admin, principal, teacher)
    router.get(
      '/',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      examController.getExams
    );

    // POST /api/v1/exams/subjects - Create subject for a class (admin, principal)
    router.post(
      '/subjects',
      checkRole('super_admin', 'admin', 'principal'),
      examController.createSubject
    );

    // GET /api/v1/exams/subjects - Fetch subjects list (admin, principal, teacher)
    router.get(
      '/subjects',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      examController.getSubjects
    );

    // POST /api/v1/exams/results - Enter / submit exam results in bulk (teacher, admin, principal)
    router.post(
      '/results',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      examController.enterResults
    );

    // GET /api/v1/exams/results/:examId - Fetch results by exam ID (teacher, admin, principal)
    router.get(
      '/results/:examId',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      examController.getResults
    );

    // GET /api/v1/exams/student/:studentId - Get student results history (admin, principal, teacher, parent, student)
    router.get(
      '/student/:studentId',
      checkRole('super_admin', 'admin', 'principal', 'teacher', 'parent', 'student'),
      examController.getStudentResult
    );

    // GET /api/v1/exams/reportcard/:studentId/:examId - Generate printable report card (admin, principal, teacher, parent, student)
    router.get(
      '/reportcard/:studentId/:examId',
      checkRole('super_admin', 'admin', 'principal', 'teacher', 'parent', 'student'),
      examController.generateReportCard
    );

  } catch (error) {
    console.error('Error configuring exam routes:', error.message);
  }
};

configureExamRoutes();

module.exports = router;
