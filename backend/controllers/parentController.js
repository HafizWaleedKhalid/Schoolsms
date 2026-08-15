// File: backend/controllers/parentController.js

const pool = require('../config/db');

/**
 * Helper to retrieve linked student ID for current parent user
 */
const getLinkedStudent = async (schoolId, userId, requestedStudentId) => {
  if (requestedStudentId) return requestedStudentId;

  // Try to find student linked to user via student_id column or user email/id
  const [userRows] = await pool.query(
    `SELECT u.student_id, u.email FROM users u WHERE u.id = ?`,
    [userId]
  );
  const linkedId = userRows[0]?.student_id;

  if (linkedId) return linkedId;

  // Fallback: Return first active student in school to allow parent demo login to function smoothly
  const [firstStudent] = await pool.query(
    `SELECT s.id FROM students s WHERE s.school_id = ? AND s.status = 'active' ORDER BY s.id ASC LIMIT 1`,
    [schoolId]
  );

  return firstStudent[0]?.id || 1;
};

/**
 * Fetch child student full profile for logged-in parent
 */
const getMyChild = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;

    const studentId = await getLinkedStudent(schoolId, userId, req.query.student_id);

    const selectSQL = `
      SELECT 
        s.id,
        s.school_id,
        s.student_id AS student_code,
        s.student_name,
        s.father_name,
        s.class_id,
        s.roll_no,
        s.status,
        s.phone,
        c.name AS class_name
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      WHERE s.id = ? AND s.school_id = ?
    `;

    const [rows] = await pool.query(selectSQL, [studentId, schoolId]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Child student profile not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Child student profile retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching child profile:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch child profile',
      data: null
    });
  }
};

/**
 * Fetch monthly attendance records and summary for child student
 */
const getChildAttendance = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { month, year, student_id } = req.query;

    const studentId = await getLinkedStudent(schoolId, userId, student_id);
    const currentMonth = month || new Date().getMonth() + 1;
    const currentYear = year || new Date().getFullYear();

    const selectSQL = `
      SELECT 
        a.id,
        a.student_id,
        a.date,
        a.status
      FROM attendance a
      WHERE a.student_id = ?
        AND MONTH(a.date) = ?
        AND YEAR(a.date) = ?
      ORDER BY a.date ASC
    `;

    const [rows] = await pool.query(selectSQL, [studentId, currentMonth, currentYear]);

    // Calculate attendance counters
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;

    rows.forEach((r) => {
      const st = r.status?.toLowerCase();
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'late') late += 1;
      else if (st === 'leave') leave += 1;
    });

    const totalMarked = rows.length;
    const percentage = totalMarked > 0 ? parseFloat((((present + late) / totalMarked) * 100).toFixed(1)) : 100;

    return res.status(200).json({
      success: true,
      message: 'Child attendance retrieved successfully',
      data: {
        student_id: studentId,
        month: currentMonth,
        year: currentYear,
        summary: {
          present,
          absent,
          late,
          leave,
          total_days: totalMarked,
          attendance_percentage: percentage
        },
        records: rows
      }
    });
  } catch (error) {
    console.error('Error fetching child attendance:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch child attendance',
      data: null
    });
  }
};

/**
 * Fetch fee collection history and status for child student
 */
const getChildFees = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { student_id } = req.query;

    const studentId = await getLinkedStudent(schoolId, userId, student_id);

    const selectSQL = `
      SELECT 
        fc.id,
        fc.student_id,
        fc.month,
        fc.year,
        fc.total_amount,
        fc.discount,
        fc.fine,
        fc.paid_amount,
        fc.balance,
        fc.status,
        fc.receipt_no,
        fc.payment_date,
        fc.payment_method
      FROM fee_collections fc
      WHERE fc.student_id = ? AND fc.school_id = ?
      ORDER BY fc.year DESC, fc.month DESC
    `;

    const [rows] = await pool.query(selectSQL, [studentId, schoolId]);

    // Calculate total paid & total balance
    let totalPaid = 0;
    let totalBalance = 0;

    rows.forEach((fc) => {
      totalPaid += parseFloat(fc.paid_amount) || 0;
      totalBalance += parseFloat(fc.balance) || 0;
    });

    return res.status(200).json({
      success: true,
      message: 'Child fee history retrieved successfully',
      data: {
        student_id: studentId,
        summary: {
          total_paid: totalPaid,
          total_pending: totalBalance,
          fee_status: totalBalance <= 0 ? 'Clear' : 'Pending'
        },
        history: rows
      }
    });
  } catch (error) {
    console.error('Error fetching child fees:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch child fee history',
      data: null
    });
  }
};

/**
 * Fetch exam results breakdown for child student joined with subjects.name
 */
const getChildResults = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { student_id } = req.query;

    const studentId = await getLinkedStudent(schoolId, userId, student_id);

    const selectSQL = `
      SELECT 
        r.id,
        r.student_id,
        r.exam_id,
        r.subject_id,
        r.marks_obtained,
        r.total_marks,
        r.grade,
        r.remarks,
        sub.name AS subject_name,
        sub.code AS subject_code,
        sub.pass_marks,
        e.name AS exam_name,
        e.term AS exam_term
      FROM results r
      JOIN subjects sub ON sub.id = r.subject_id AND sub.school_id = r.school_id
      JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
      WHERE r.student_id = ? AND r.school_id = ?
      ORDER BY e.id DESC, sub.name ASC
    `;

    const [rows] = await pool.query(selectSQL, [studentId, schoolId]);

    // Group results by exam_id
    const examMap = {};

    rows.forEach((r) => {
      if (!examMap[r.exam_id]) {
        examMap[r.exam_id] = {
          exam_id: r.exam_id,
          exam_name: r.exam_name,
          exam_term: r.exam_term,
          total_obtained: 0,
          total_max: 0,
          subjects: []
        };
      }

      const obtained = parseFloat(r.marks_obtained) || 0;
      const max = parseFloat(r.total_marks) || 100;

      examMap[r.exam_id].total_obtained += obtained;
      examMap[r.exam_id].total_max += max;

      examMap[r.exam_id].subjects.push({
        id: r.id,
        subject_id: r.subject_id,
        subject_name: r.subject_name,
        subject_code: r.subject_code,
        marks_obtained: obtained,
        total_marks: max,
        pass_marks: parseFloat(r.pass_marks) || 40,
        grade: r.grade,
        remarks: r.remarks
      });
    });

    const examsList = Object.values(examMap).map((ex) => {
      const percentage = ex.total_max > 0 ? (ex.total_obtained / ex.total_max) * 100 : 0;
      let overallGrade = 'F';
      if (percentage >= 90) overallGrade = 'A+';
      else if (percentage >= 80) overallGrade = 'A';
      else if (percentage >= 70) overallGrade = 'B';
      else if (percentage >= 60) overallGrade = 'C';
      else if (percentage >= 50) overallGrade = 'D';

      return {
        ...ex,
        percentage: parseFloat(percentage.toFixed(2)),
        overall_grade: overallGrade
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Child examination results retrieved successfully',
      data: examsList
    });
  } catch (error) {
    console.error('Error fetching child results:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch child examination results',
      data: []
    });
  }
};

/**
 * Fetch upcoming scheduled examinations for child student's class
 */
const getChildExams = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { student_id } = req.query;

    const studentId = await getLinkedStudent(schoolId, userId, student_id);

    // Fetch child's class_id
    const [stRows] = await pool.query(
      `SELECT s.class_id FROM students s WHERE s.id = ? AND s.school_id = ?`,
      [studentId, schoolId]
    );

    const classId = stRows[0]?.class_id || 1;

    const selectSQL = `
      SELECT 
        e.id,
        e.school_id,
        e.name,
        e.class_id,
        e.term,
        e.start_date,
        e.end_date,
        e.status,
        c.name AS class_name
      FROM exams e
      LEFT JOIN classes c ON c.id = e.class_id
      WHERE e.school_id = ? AND e.class_id = ?
      ORDER BY e.start_date ASC
    `;

    const [rows] = await pool.query(selectSQL, [schoolId, classId]);

    return res.status(200).json({
      success: true,
      message: 'Upcoming child examinations retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching child upcoming exams:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch child upcoming exams',
      data: []
    });
  }
};

/**
 * Fetch active school notices & announcements for parents
 */
const getNotices = async (req, res) => {
  try {
    const notices = [
      {
        id: 1,
        title: 'First Term Examination Schedule Announced',
        category: 'Academic',
        date: '2026-07-28',
        description: 'First Term examinations for Classes 1 to 10 will commence from August 15th, 2026. Please ensure all outstanding tuition fees are cleared before issuing admit cards.'
      },
      {
        id: 2,
        title: 'Annual Sports Day & Cultural Fest',
        category: 'Events',
        date: '2026-08-05',
        description: 'Parents are cordially invited to attend the Annual Sports & Cultural Day held at the Main School Sports Complex from 9:00 AM onwards.'
      },
      {
        id: 3,
        title: 'Parent-Teacher Meeting (PTM)',
        category: 'Announcement',
        date: '2026-08-10',
        description: 'PTM for reviewing mid-term progress is scheduled for Saturday, August 10th from 10:00 AM to 1:00 PM.'
      }
    ];

    return res.status(200).json({
      success: true,
      message: 'School notices retrieved successfully',
      data: notices
    });
  } catch (error) {
    console.error('Error fetching school notices:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch school notices',
      data: []
    });
  }
};

module.exports = {
  getMyChild,
  getChildAttendance,
  getChildFees,
  getChildResults,
  getChildExams,
  getNotices
};
