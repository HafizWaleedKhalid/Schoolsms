// File: backend/controllers/reportController.js

const pool = require('../config/db');

/**
 * Get student analytics report including class distribution, status counts, and gender breakdown
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getStudentReport = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    // Total, active, and inactive student counts
    const countSQL = `
      SELECT 
        COUNT(*) AS total_students,
        SUM(CASE WHEN s.status = 'active' THEN 1 ELSE 0 END) AS active_students,
        SUM(CASE WHEN s.status != 'active' THEN 1 ELSE 0 END) AS inactive_students
      FROM students s
      WHERE s.school_id = ?
    `;
    const [countRows] = await pool.query(countSQL, [schoolId]);

    // Student counts grouped by class
    const classSQL = `
      SELECT 
        s.class_id,
        COUNT(*) AS total,
        SUM(CASE WHEN s.status = 'active' THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN s.status != 'active' THEN 1 ELSE 0 END) AS inactive
      FROM students s
      WHERE s.school_id = ?
      GROUP BY s.class_id
      ORDER BY CAST(s.class_id AS UNSIGNED) ASC
    `;
    const [classRows] = await pool.query(classSQL, [schoolId]);

    // Gender distribution breakdown
    const genderSQL = `
      SELECT 
        COALESCE(s.gender, 'Unspecified') AS gender,
        COUNT(*) AS count
      FROM students s
      WHERE s.school_id = ?
      GROUP BY s.gender
    `;
    const [genderRows] = await pool.query(genderSQL, [schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Student report retrieved successfully',
      data: {
        summary: countRows[0] || { total_students: 0, active_students: 0, inactive_students: 0 },
        by_class: classRows,
        by_gender: genderRows
      }
    });
  } catch (error) {
    console.error('Error generating student report:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate student report',
      data: null
    });
  }
};

/**
 * Get class-wise attendance summary report for specified month and year
 * @param {Object} req - Express request object containing month, year query params
 * @param {Object} res - Express response object
 */
const getAttendanceReport = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const month = parseInt(req.query.month, 10) || (new Date().getMonth() + 1);
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();

    // Query attendance records joined with students by class
    const reportSQL = `
      SELECT 
        s.class_id,
        COUNT(DISTINCT s.id) AS total_students,
        COUNT(a.id) AS total_attendance_logs,
        SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_count,
        SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late_count,
        SUM(CASE WHEN a.status = 'leave' THEN 1 ELSE 0 END) AS leave_count
      FROM students s
      LEFT JOIN attendance a ON s.id = a.student_id 
        AND a.school_id = s.school_id
        AND MONTH(a.date) = ? 
        AND YEAR(a.date) = ?
      WHERE s.school_id = ?
      GROUP BY s.class_id
      ORDER BY CAST(s.class_id AS UNSIGNED) ASC
    `;

    const [rows] = await pool.query(reportSQL, [month, year, schoolId]);

    // Calculate present, absent, late percentages per class
    const formattedData = rows.map((r) => {
      const logs = r.total_attendance_logs || 1;
      return {
        class_id: r.class_id,
        total_students: r.total_students,
        present_count: r.present_count || 0,
        absent_count: r.absent_count || 0,
        late_count: r.late_count || 0,
        leave_count: r.leave_count || 0,
        present_percentage: Math.round(((r.present_count || 0) / logs) * 100),
        absent_percentage: Math.round(((r.absent_count || 0) / logs) * 100),
        late_percentage: Math.round(((r.late_count || 0) / logs) * 100)
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Attendance report retrieved successfully',
      data: {
        month,
        year,
        classes: formattedData
      }
    });
  } catch (error) {
    console.error('Error generating attendance report:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate attendance report',
      data: null
    });
  }
};

/**
 * Get fee collections and financial pending balance report
 * @param {Object} req - Express request object containing month, year query params
 * @param {Object} res - Express response object
 */
const getFeeReport = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const month = parseInt(req.query.month, 10) || (new Date().getMonth() + 1);
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();

    // Summary totals for specified month/year
    const summarySQL = `
      SELECT 
        SUM(fc.paid_amount) AS total_collected,
        SUM(fc.balance) AS total_pending,
        SUM(fc.discount) AS total_discount,
        SUM(fc.fine) AS total_fine,
        COUNT(DISTINCT CASE WHEN fc.balance > 0 OR fc.status != 'paid' THEN fc.student_id END) AS defaulters_count
      FROM fee_collections fc
      WHERE fc.school_id = ? AND fc.month = ? AND fc.year = ?
    `;
    const [summaryRows] = await pool.query(summarySQL, [schoolId, month, year]);

    // Monthly breakdown list for the target year
    const monthlySQL = `
      SELECT 
        fc.month,
        fc.year,
        COUNT(fc.id) AS total_bills,
        SUM(fc.paid_amount) AS collected_amount,
        SUM(fc.balance) AS pending_amount,
        SUM(fc.total_amount) AS expected_amount
      FROM fee_collections fc
      WHERE fc.school_id = ? AND fc.year = ?
      GROUP BY fc.month, fc.year
      ORDER BY fc.month ASC
    `;
    const [monthlyRows] = await pool.query(monthlySQL, [schoolId, year]);

    return res.status(200).json({
      success: true,
      message: 'Fee report retrieved successfully',
      data: {
        month,
        year,
        summary: summaryRows[0] || { total_collected: 0, total_pending: 0, defaulters_count: 0 },
        monthly_breakdown: monthlyRows
      }
    });
  } catch (error) {
    console.error('Error generating fee report:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate fee report',
      data: null
    });
  }
};

/**
 * Get examination results, pass/fail rates, subject averages, and top performers
 * @param {Object} req - Express request object containing exam_id query param
 * @param {Object} res - Express response object
 */
const getExamReport = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { exam_id } = req.query;

    // Get exam list for selector
    const examsSQL = `SELECT e.id, e.name, e.term, YEAR(e.start_date) AS year FROM exams e WHERE e.school_id = ? ORDER BY e.id DESC`;
    const [exams] = await pool.query(examsSQL, [schoolId]);

    const targetExamId = exam_id || (exams.length > 0 ? exams[0].id : null);

    if (!targetExamId) {
      return res.status(200).json({
        success: true,
        message: 'No exams found',
        data: { exams: [], class_performance: [], top_performers: [] }
      });
    }

    // Class performance pass/fail breakdown
    const classPerfSQL = `
      SELECT 
        s.class_id,
        COUNT(DISTINCT r.student_id) AS total_students,
        AVG(r.marks_obtained) AS average_marks,
        SUM(CASE WHEN r.marks_obtained >= 33 THEN 1 ELSE 0 END) AS pass_count,
        SUM(CASE WHEN r.marks_obtained < 33 THEN 1 ELSE 0 END) AS fail_count
      FROM results r
      JOIN students s ON s.id = r.student_id AND s.school_id = r.school_id
      WHERE r.school_id = ? AND r.exam_id = ?
      GROUP BY s.class_id
      ORDER BY CAST(s.class_id AS UNSIGNED) ASC
    `;
    const [classRows] = await pool.query(classPerfSQL, [schoolId, targetExamId]);

    // Top 5 performers overall
    const topPerformersSQL = `
      SELECT 
        s.id AS student_id,
        s.student_name,
        s.roll_no,
        s.class_id,
        SUM(r.marks_obtained) AS total_marks_obtained,
        COUNT(r.subject_id) AS total_subjects
      FROM results r
      JOIN students s ON s.id = r.student_id AND s.school_id = r.school_id
      WHERE r.school_id = ? AND r.exam_id = ?
      GROUP BY r.student_id, s.id, s.student_name, s.roll_no, s.class_id
      ORDER BY total_marks_obtained DESC
      LIMIT 5
    `;
    const [topPerformers] = await pool.query(topPerformersSQL, [schoolId, targetExamId]);

    return res.status(200).json({
      success: true,
      message: 'Exam report retrieved successfully',
      data: {
        exam_id: targetExamId,
        exams,
        class_performance: classRows,
        top_performers: topPerformers
      }
    });
  } catch (error) {
    console.error('Error generating exam report:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate exam report',
      data: null
    });
  }
};

/**
 * Get staff & HR report including department counts and total payroll
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getStaffReport = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    // Staff summary count & active/inactive status
    const summarySQL = `
      SELECT 
        COUNT(*) AS total_staff,
        SUM(CASE WHEN st.status = 'active' THEN 1 ELSE 0 END) AS active_staff,
        SUM(CASE WHEN st.status != 'active' THEN 1 ELSE 0 END) AS inactive_staff,
        SUM(st.salary) AS total_payroll
      FROM staff st
      WHERE st.school_id = ?
    `;
    const [summaryRows] = await pool.query(summarySQL, [schoolId]);

    // Department breakdown
    const deptSQL = `
      SELECT 
        COALESCE(st.department, 'General') AS department,
        COUNT(*) AS staff_count,
        SUM(st.salary) AS department_payroll
      FROM staff st
      WHERE st.school_id = ?
      GROUP BY st.department
      ORDER BY staff_count DESC
    `;
    const [deptRows] = await pool.query(deptSQL, [schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Staff report retrieved successfully',
      data: {
        summary: summaryRows[0] || { total_staff: 0, active_staff: 0, inactive_staff: 0, total_payroll: 0 },
        by_department: deptRows
      }
    });
  } catch (error) {
    console.error('Error generating staff report:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate staff report',
      data: null
    });
  }
};

/**
 * Get single-call dashboard summary metrics for quick reporting
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getDashboardSummary = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    const todayStr = new Date().toISOString().split('T')[0];

    // Total Students
    const [students] = await pool.query(`SELECT COUNT(*) AS total FROM students WHERE school_id = ?`, [schoolId]);
    
    // Total Staff
    const [staff] = await pool.query(`SELECT COUNT(*) AS total FROM staff WHERE school_id = ?`, [schoolId]);
    
    // Fee Collected This Month
    const [fees] = await pool.query(
      `SELECT SUM(paid_amount) AS total FROM fee_collections WHERE school_id = ? AND month = ? AND year = ?`,
      [schoolId, currentMonth, currentYear]
    );

    // Today Attendance Rate
    const [att] = await pool.query(
      `SELECT 
        COUNT(*) AS total_logs,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count
       FROM attendance WHERE school_id = ? AND date = ?`,
      [schoolId, todayStr]
    );

    const totalLogs = att[0]?.total_logs || 0;
    const presentCount = att[0]?.present_count || 0;
    const todayAttendancePercentage = totalLogs > 0 ? Math.round((presentCount / totalLogs) * 100) : 100;

    return res.status(200).json({
      success: true,
      message: 'Summary report retrieved successfully',
      data: {
        total_students: students[0]?.total || 0,
        total_staff: staff[0]?.total || 0,
        fee_collected_month: parseFloat(fees[0]?.total || 0),
        today_attendance_percentage: todayAttendancePercentage
      }
    });
  } catch (error) {
    console.error('Error generating summary report:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate summary report',
      data: null
    });
  }
};

module.exports = {
  getStudentReport,
  getAttendanceReport,
  getFeeReport,
  getExamReport,
  getStaffReport,
  getDashboardSummary
};
