// File: backend/controllers/attendanceController.js

const pool = require('../config/db');

/**
 * Helper function to ensure attendance and leave_requests database tables exist
 */
const ensureAttendanceTables = async () => {
  try {
    const createAttendanceSQL = `
      CREATE TABLE IF NOT EXISTS attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        school_id INT NOT NULL,
        student_id INT NOT NULL,
        class_id VARCHAR(50) NOT NULL,
        date DATE NOT NULL,
        status ENUM('present', 'absent', 'late', 'leave') DEFAULT 'present',
        remarks VARCHAR(255),
        marked_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_student_school_date (school_id, student_id, date),
        INDEX (school_id),
        INDEX (class_id),
        INDEX (date),
        INDEX (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;

    const createLeaveSQL = `
      CREATE TABLE IF NOT EXISTS leave_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        school_id INT NOT NULL,
        student_id INT NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        reason TEXT,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        applied_by INT,
        approved_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX (school_id),
        INDEX (student_id),
        INDEX (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;

    await pool.query(createAttendanceSQL);
    await pool.query(createLeaveSQL);
  } catch (error) {
    console.error('Error ensuring attendance tables exist:', error.message);
  }
};

// Initialize tables on module load
ensureAttendanceTables();

/**
 * Bulk insert or update attendance records for an entire class in a single query
 */
const markAttendance = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { class_id, date, records } = req.body;

    if (!class_id || !date || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'class_id, date, and non-empty records array are required',
        data: null
      });
    }

    const attendanceDate = date.split('T')[0];

    // Build values array for bulk insert (without section column in attendance table)
    const values = records.map((rec) => [
      schoolId,
      rec.student_id,
      class_id,
      attendanceDate,
      rec.status || 'present',
      rec.remarks || '',
      userId
    ]);

    const bulkInsertSQL = `
      INSERT INTO attendance (school_id, student_id, class_id, date, status, remarks, marked_by)
      VALUES ?
      ON DUPLICATE KEY UPDATE
        status = VALUES(status),
        remarks = VALUES(remarks),
        marked_by = VALUES(marked_by)
    `;

    await pool.query(bulkInsertSQL, [values]);

    return res.status(200).json({
      success: true,
      message: `Attendance marked successfully for ${records.length} students`,
      data: {
        class_id,
        date: attendanceDate,
        total_records: records.length
      }
    });
  } catch (error) {
    console.error('Error marking attendance:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to mark attendance',
      data: null
    });
  }
};

/**
 * Get student roster for a class with attendance status for specified date
 * Joins classes table to retrieve section information dynamically
 */
const getAttendanceByClass = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { classId } = req.params;
    const { date, section } = req.query;

    const targetDate = date ? date.split('T')[0] : new Date().toISOString().split('T')[0];

    let studentsSQL = `
      SELECT 
        s.id AS student_id,
        s.student_id AS student_code,
        s.student_name,
        s.father_name,
        s.class_id,
        COALESCE(c.section, s.section, 'A') AS section,
        s.roll_no,
        COALESCE(a.status, 'present') AS status,
        a.remarks,
        a.date AS attendance_date
      FROM students s
      LEFT JOIN classes c ON s.class_id = c.id AND c.school_id = s.school_id
      LEFT JOIN attendance a ON s.id = a.student_id AND a.date = ? AND a.school_id = ?
      WHERE s.school_id = ? AND s.class_id = ? AND s.status = 'active'
    `;

    const queryParams = [targetDate, schoolId, schoolId, classId];

    if (section && section !== 'all') {
      studentsSQL += ` AND (s.section = ? OR c.section = ?)`;
      queryParams.push(section, section);
    }

    studentsSQL += ` ORDER BY s.roll_no ASC, s.student_name ASC`;

    const [rows] = await pool.query(studentsSQL, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Class attendance records retrieved successfully',
      data: {
        class_id: classId,
        date: targetDate,
        students: rows
      }
    });
  } catch (error) {
    console.error('Error fetching attendance by class:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve class attendance',
      data: []
    });
  }
};

/**
 * Get attendance history and summary for a single student filtered by month and year
 */
const getStudentAttendance = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { studentId } = req.params;
    const { month, year } = req.query;

    const currentYear = parseInt(year, 10) || new Date().getFullYear();
    const currentMonth = parseInt(month, 10) || new Date().getMonth() + 1;

    const startDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
    // Last day of month
    const endDate = new Date(currentYear, currentMonth, 0).toISOString().split('T')[0];

    const attendanceSQL = `
      SELECT id, date, status, remarks, created_at
      FROM attendance
      WHERE school_id = ? AND student_id = ? AND date BETWEEN ? AND ?
      ORDER BY date ASC
    `;

    const [records] = await pool.query(attendanceSQL, [schoolId, studentId, startDate, endDate]);

    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;

    records.forEach((rec) => {
      if (rec.status === 'present') present++;
      else if (rec.status === 'absent') absent++;
      else if (rec.status === 'late') late++;
      else if (rec.status === 'leave') leave++;
    });

    const totalMarked = records.length;
    const percentage = totalMarked > 0 ? Math.round(((present + late) / totalMarked) * 100) : 100;

    return res.status(200).json({
      success: true,
      message: 'Student attendance history retrieved successfully',
      data: {
        student_id: studentId,
        month: currentMonth,
        year: currentYear,
        summary: {
          total_days: totalMarked,
          present,
          absent,
          late,
          leave,
          percentage
        },
        records
      }
    });
  } catch (error) {
    console.error('Error fetching student attendance:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve student attendance history',
      data: null
    });
  }
};

/**
 * Get school-wide attendance summary for dashboard overview and class breakdown
 */
const getAttendanceSummary = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { date } = req.query;

    const targetDate = date ? date.split('T')[0] : new Date().toISOString().split('T')[0];

    // Total active students in school
    const [totalStudentsRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM students WHERE school_id = ? AND status = 'active'`,
      [schoolId]
    );
    const totalStudents = totalStudentsRows[0]?.total || 0;

    // Attendance counts for target date
    const summarySQL = `
      SELECT 
        status,
        COUNT(*) AS count
      FROM attendance
      WHERE school_id = ? AND date = ?
      GROUP BY status
    `;
    const [statusRows] = await pool.query(summarySQL, [schoolId, targetDate]);

    let presentToday = 0;
    let absentToday = 0;
    let lateToday = 0;
    let leaveToday = 0;

    statusRows.forEach((row) => {
      if (row.status === 'present') presentToday = row.count;
      if (row.status === 'absent') absentToday = row.count;
      if (row.status === 'late') lateToday = row.count;
      if (row.status === 'leave') leaveToday = row.count;
    });

    const totalMarked = presentToday + absentToday + lateToday + leaveToday;
    const percentage = totalMarked > 0 ? Math.round(((presentToday + lateToday) / totalMarked) * 100) : 0;

    // Class-wise breakdown
    const classBreakdownSQL = `
      SELECT 
        s.class_id,
        COUNT(DISTINCT s.id) AS total_students,
        COUNT(DISTINCT CASE WHEN a.status = 'present' THEN s.id END) AS present_count,
        COUNT(DISTINCT CASE WHEN a.status = 'absent' THEN s.id END) AS absent_count,
        COUNT(DISTINCT CASE WHEN a.status = 'late' THEN s.id END) AS late_count,
        COUNT(DISTINCT CASE WHEN a.status = 'leave' THEN s.id END) AS leave_count
      FROM students s
      LEFT JOIN attendance a ON s.id = a.student_id AND a.date = ? AND a.school_id = ?
      WHERE s.school_id = ? AND s.status = 'active'
      GROUP BY s.class_id
      ORDER BY CAST(s.class_id AS UNSIGNED) ASC, s.class_id ASC
    `;
    const [classRows] = await pool.query(classBreakdownSQL, [targetDate, schoolId, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Attendance summary retrieved successfully',
      data: {
        date: targetDate,
        total_students: totalStudents,
        present_today: presentToday,
        absent_today: absentToday,
        late_today: lateToday,
        leave_today: leaveToday,
        percentage_today: percentage,
        class_breakdown: classRows
      }
    });
  } catch (error) {
    console.error('Error fetching attendance summary:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve attendance summary',
      data: null
    });
  }
};

/**
 * Submit a student leave request
 */
const markLeaveRequest = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { student_id, start_date, end_date, reason } = req.body;

    if (!student_id || !start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'student_id, start_date, and end_date are required',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO leave_requests (school_id, student_id, start_date, end_date, reason, applied_by, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      student_id,
      start_date,
      end_date,
      reason || '',
      userId
    ]);

    return res.status(201).json({
      success: true,
      message: 'Leave request submitted successfully',
      data: {
        id: result.insertId,
        student_id,
        start_date,
        end_date,
        status: 'pending'
      }
    });
  } catch (error) {
    console.error('Error creating leave request:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit leave request',
      data: null
    });
  }
};

/**
 * Approve or reject a leave request
 */
const updateLeaveStatus = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Valid status ("approved" or "rejected") is required',
        data: null
      });
    }

    const updateSQL = `
      UPDATE leave_requests
      SET status = ?, approved_by = ?
      WHERE id = ? AND school_id = ?
    `;

    const [result] = await pool.query(updateSQL, [status, userId, id, schoolId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Leave request record not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: `Leave request ${status} successfully`,
      data: { id, status }
    });
  } catch (error) {
    console.error('Error updating leave status:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update leave status',
      data: null
    });
  }
};

module.exports = {
  markAttendance,
  getAttendanceByClass,
  getStudentAttendance,
  getAttendanceSummary,
  markLeaveRequest,
  updateLeaveStatus
};
