// File: backend/controllers/timetableController.js

const pool = require('../config/db');

/**
 * Helper function to ensure timetables database table exists and has necessary columns
 */
const ensureTimetableTable = async () => {
  try {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS timetables (
        id INT AUTO_INCREMENT PRIMARY KEY,
        school_id INT NOT NULL,
        class_id VARCHAR(50) NOT NULL,
        section VARCHAR(50) DEFAULT 'A',
        day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday') NOT NULL,
        period_number INT NOT NULL,
        period_type VARCHAR(50) DEFAULT 'Class',
        subject VARCHAR(100) NOT NULL,
        teacher_id INT DEFAULT NULL,
        teacher_name VARCHAR(100) DEFAULT NULL,
        start_time VARCHAR(20) NOT NULL,
        end_time VARCHAR(20) NOT NULL,
        room_number VARCHAR(50) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX (school_id),
        INDEX (class_id),
        INDEX (teacher_id),
        INDEX (day_of_week)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;
    await pool.query(createTableSQL);

    // Safely add period_type column if upgrading existing table
    try {
      await pool.query("ALTER TABLE timetables ADD COLUMN period_type VARCHAR(50) DEFAULT 'Class'");
    } catch (e) {
      // Column likely already exists
    }
  } catch (error) {
    console.error('Error ensuring timetables table exists:', error.message);
  }
};

// Auto-initialize table on controller load
ensureTimetableTable();

/**
 * Get timetable entries for a specific class
 * GET /api/v1/timetable/class/:classId
 */
const getTimetableByClass = async (req, res) => {
  try {
    const { classId } = req.params;
    const { day, section } = req.query;
    const schoolId = req.user?.school_id || 1;

    let query = 'SELECT * FROM timetables WHERE school_id = ? AND class_id = ?';
    const params = [schoolId, classId];

    if (section) {
      query += ' AND section = ?';
      params.push(section);
    }

    if (day) {
      query += ' AND day_of_week = ?';
      params.push(day);
    }

    query += ' ORDER BY FIELD(day_of_week, "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"), period_number ASC';

    const [rows] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: rows,
      message: 'Timetable retrieved successfully'
    });
  } catch (error) {
    console.error('Error in getTimetableByClass:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve timetable',
      error: error.message
    });
  }
};

/**
 * Get timetable entries for a specific teacher
 * GET /api/v1/timetable/teacher/:teacherId
 */
const getTimetableByTeacher = async (req, res) => {
  try {
    const { teacherId } = req.params;
    const schoolId = req.user?.school_id || 1;

    const query = `
      SELECT * FROM timetables 
      WHERE school_id = ? AND (teacher_id = ? OR teacher_name LIKE ?)
      ORDER BY FIELD(day_of_week, "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"), period_number ASC
    `;
    const params = [schoolId, teacherId, `%${teacherId}%`];

    const [rows] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: rows,
      message: 'Teacher schedule retrieved successfully'
    });
  } catch (error) {
    console.error('Error in getTimetableByTeacher:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve teacher schedule',
      error: error.message
    });
  }
};

/**
 * Create a new period slot with Conflict Checking
 * POST /api/v1/timetable
 */
const createTimetableEntry = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      class_id,
      section = 'A',
      day_of_week,
      period_number,
      period_type = 'Class',
      subject,
      teacher_id,
      teacher_name,
      start_time,
      end_time,
      room_number
    } = req.body;

    if (!class_id || !day_of_week || !period_number || !subject || !start_time || !end_time) {
      return res.status(400).json({
        success: false,
        message: 'Required fields missing (class_id, day_of_week, period_number, subject, start_time, end_time)'
      });
    }

    // 1. Conflict Check: Same class cannot have two periods at same time on same day
    const classConflictSQL = `
      SELECT id, subject FROM timetables 
      WHERE school_id = ? AND class_id = ? AND section = ? AND day_of_week = ? AND period_number = ?
    `;
    const [existingClassPeriod] = await pool.query(classConflictSQL, [
      schoolId, class_id, section, day_of_week, period_number
    ]);

    if (existingClassPeriod.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Conflict Error: ${class_id} (Section ${section}) already has "${existingClassPeriod[0].subject}" scheduled for Period #${period_number} on ${day_of_week}.`
      });
    }

    // 2. Conflict Check: Same teacher cannot have two classes at same period on same day
    if (teacher_name && teacher_name.trim() !== '') {
      const teacherConflictSQL = `
        SELECT id, class_id, section FROM timetables 
        WHERE school_id = ? AND day_of_week = ? AND period_number = ? AND (teacher_name = ? OR (teacher_id IS NOT NULL AND teacher_id = ?))
      `;
      const [existingTeacherPeriod] = await pool.query(teacherConflictSQL, [
        schoolId, day_of_week, period_number, teacher_name, teacher_id || -1
      ]);

      if (existingTeacherPeriod.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Conflict Error: Teacher "${teacher_name}" is already assigned to ${existingTeacherPeriod[0].class_id} (${existingTeacherPeriod[0].section}) during Period #${period_number} on ${day_of_week}.`
        });
      }
    }

    const insertSQL = `
      INSERT INTO timetables 
      (school_id, class_id, section, day_of_week, period_number, period_type, subject, teacher_id, teacher_name, start_time, end_time, room_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      class_id,
      section,
      day_of_week,
      period_number,
      period_type,
      subject,
      teacher_id || null,
      teacher_name || null,
      start_time,
      end_time,
      room_number || null
    ]);

    return res.status(201).json({
      success: true,
      data: { id: result.insertId, ...req.body, school_id: schoolId },
      message: 'Timetable entry created successfully'
    });
  } catch (error) {
    console.error('Error in createTimetableEntry:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create timetable entry',
      error: error.message
    });
  }
};

/**
 * Update an existing period slot with Conflict Checking
 * PUT /api/v1/timetable/:id
 */
const updateTimetableEntry = async (req, res) => {
  try {
    const { id } = req.params;
    const schoolId = req.user?.school_id || 1;
    const {
      class_id,
      section = 'A',
      day_of_week,
      period_number,
      period_type = 'Class',
      subject,
      teacher_id,
      teacher_name,
      start_time,
      end_time,
      room_number
    } = req.body;

    // 1. Conflict Check: Class period duplicate (exclude current entry ID)
    const classConflictSQL = `
      SELECT id, subject FROM timetables 
      WHERE school_id = ? AND class_id = ? AND section = ? AND day_of_week = ? AND period_number = ? AND id != ?
    `;
    const [existingClassPeriod] = await pool.query(classConflictSQL, [
      schoolId, class_id, section, day_of_week, period_number, id
    ]);

    if (existingClassPeriod.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Conflict Error: ${class_id} (Section ${section}) already has "${existingClassPeriod[0].subject}" scheduled for Period #${period_number} on ${day_of_week}.`
      });
    }

    // 2. Conflict Check: Teacher double-booking (exclude current entry ID)
    if (teacher_name && teacher_name.trim() !== '') {
      const teacherConflictSQL = `
        SELECT id, class_id, section FROM timetables 
        WHERE school_id = ? AND day_of_week = ? AND period_number = ? AND (teacher_name = ? OR (teacher_id IS NOT NULL AND teacher_id = ?)) AND id != ?
      `;
      const [existingTeacherPeriod] = await pool.query(teacherConflictSQL, [
        schoolId, day_of_week, period_number, teacher_name, teacher_id || -1, id
      ]);

      if (existingTeacherPeriod.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Conflict Error: Teacher "${teacher_name}" is already assigned to ${existingTeacherPeriod[0].class_id} (${existingTeacherPeriod[0].section}) during Period #${period_number} on ${day_of_week}.`
        });
      }
    }

    const updateSQL = `
      UPDATE timetables 
      SET class_id = COALESCE(?, class_id),
          section = COALESCE(?, section),
          day_of_week = COALESCE(?, day_of_week),
          period_number = COALESCE(?, period_number),
          period_type = COALESCE(?, period_type),
          subject = COALESCE(?, subject),
          teacher_id = COALESCE(?, teacher_id),
          teacher_name = COALESCE(?, teacher_name),
          start_time = COALESCE(?, start_time),
          end_time = COALESCE(?, end_time),
          room_number = COALESCE(?, room_number)
      WHERE id = ? AND school_id = ?
    `;

    const [result] = await pool.query(updateSQL, [
      class_id, section, day_of_week, period_number, period_type, subject,
      teacher_id, teacher_name, start_time, end_time, room_number,
      id, schoolId
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Timetable entry not found or unauthorized'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Timetable entry updated successfully'
    });
  } catch (error) {
    console.error('Error in updateTimetableEntry:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update timetable entry',
      error: error.message
    });
  }
};

/**
 * Copy all periods from one day to another day for a class
 * POST /api/v1/timetable/copy
 */
const copyDayTimetable = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { class_id, section = 'A', from_day, to_day } = req.body;

    if (!class_id || !from_day || !to_day) {
      return res.status(400).json({
        success: false,
        message: 'Required fields missing: class_id, from_day, to_day'
      });
    }

    if (from_day === to_day) {
      return res.status(400).json({
        success: false,
        message: 'Source day (from_day) and target day (to_day) cannot be the same.'
      });
    }

    // 1. Fetch periods from source day
    const selectSQL = `
      SELECT * FROM timetables 
      WHERE school_id = ? AND class_id = ? AND section = ? AND day_of_week = ?
    `;
    const [sourcePeriods] = await pool.query(selectSQL, [schoolId, class_id, section, from_day]);

    if (sourcePeriods.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No periods found for ${class_id} on ${from_day} to copy.`
      });
    }

    // 2. Clear existing entries on target day
    const deleteSQL = `
      DELETE FROM timetables 
      WHERE school_id = ? AND class_id = ? AND section = ? AND day_of_week = ?
    `;
    await pool.query(deleteSQL, [schoolId, class_id, section, to_day]);

    // 3. Duplicate entries into target day
    const insertSQL = `
      INSERT INTO timetables 
      (school_id, class_id, section, day_of_week, period_number, period_type, subject, teacher_id, teacher_name, start_time, end_time, room_number)
      VALUES ?
    `;

    const valuesToInsert = sourcePeriods.map(p => [
      schoolId,
      p.class_id,
      p.section || 'A',
      to_day,
      p.period_number,
      p.period_type || 'Class',
      p.subject,
      p.teacher_id || null,
      p.teacher_name || null,
      p.start_time,
      p.end_time,
      p.room_number || null
    ]);

    await pool.query(insertSQL, [valuesToInsert]);

    return res.status(200).json({
      success: true,
      message: `Successfully copied ${sourcePeriods.length} period slots from ${from_day} to ${to_day} for ${class_id}.`
    });
  } catch (error) {
    console.error('Error in copyDayTimetable:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to copy timetable',
      error: error.message
    });
  }
};

/**
 * Delete a period slot
 * DELETE /api/v1/timetable/:id
 */
const deleteTimetableEntry = async (req, res) => {
  try {
    const { id } = req.params;
    const schoolId = req.user?.school_id || 1;

    const [result] = await pool.query(
      'DELETE FROM timetables WHERE id = ? AND school_id = ?',
      [id, schoolId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Timetable entry not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Timetable entry deleted successfully'
    });
  } catch (error) {
    console.error('Error in deleteTimetableEntry:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete timetable entry',
      error: error.message
    });
  }
};

module.exports = {
  getTimetableByClass,
  getTimetableByTeacher,
  createTimetableEntry,
  updateTimetableEntry,
  copyDayTimetable,
  deleteTimetableEntry
};
