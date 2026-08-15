// File: backend/routes/timetableRoutes.js

const express = require('express');
const router = express.Router();
const timetableController = require('../controllers/timetableController');
const { verifyToken, checkRole } = require('../middleware/auth');

/**
 * Configure routes for Timetable Module
 */
const configureTimetableRoutes = () => {
  // Apply JWT authentication middleware to all timetable routes
  router.use(verifyToken);

  // GET /api/v1/timetable/class/:classId - Retrieve timetable for a class
  router.get(
    '/class/:classId',
    checkRole('super_admin', 'admin', 'principal', 'teacher', 'student', 'parent'),
    timetableController.getTimetableByClass
  );

  // GET /api/v1/timetable/teacher/:teacherId - Retrieve teacher schedule
  router.get(
    '/teacher/:teacherId',
    checkRole('super_admin', 'admin', 'principal', 'teacher'),
    timetableController.getTimetableByTeacher
  );

  // POST /api/v1/timetable - Create single period entry (with conflict check)
  router.post(
    '/',
    checkRole('super_admin', 'admin', 'principal'),
    timetableController.createTimetableEntry
  );

  // POST /api/v1/timetable/copy - Copy day timetable
  router.post(
    '/copy',
    checkRole('super_admin', 'admin', 'principal'),
    timetableController.copyDayTimetable
  );

  // PUT /api/v1/timetable/:id - Update timetable entry
  router.put(
    '/:id',
    checkRole('super_admin', 'admin', 'principal'),
    timetableController.updateTimetableEntry
  );

  // DELETE /api/v1/timetable/:id - Delete timetable entry
  router.delete(
    '/:id',
    checkRole('super_admin', 'admin', 'principal'),
    timetableController.deleteTimetableEntry
  );
};

configureTimetableRoutes();

module.exports = router;
