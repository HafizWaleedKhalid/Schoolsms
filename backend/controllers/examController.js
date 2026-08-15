// File: backend/controllers/examController.js

const pool = require('../config/db');

/**
 * Calculate letter grade based on marks obtained vs total marks
 * 90-100 = A+, 80-89 = A, 70-79 = B, 60-69 = C, 50-59 = D, below 50 = F
 * @param {number} marksObtained - Marks obtained by student
 * @param {number} totalMarks - Maximum total marks for subject
 * @returns {string} Calculated letter grade
 */
const calculateGrade = (marksObtained, totalMarks = 100) => {
  if (!totalMarks || totalMarks <= 0) return 'F';
  const percentage = (parseFloat(marksObtained) / parseFloat(totalMarks)) * 100;

  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B';
  if (percentage >= 60) return 'C';
  if (percentage >= 50) return 'D';
  return 'F';
};

/**
 * Create a new exam record for current school
 */
const createExam = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { name, class_id, term, start_date, end_date, status = 'scheduled' } = req.body;

    if (!name || !class_id || !term || !start_date) {
      return res.status(400).json({
        success: false,
        message: 'name, class_id, term, and start_date are required fields',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO exams (school_id, name, class_id, term, start_date, end_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      name.trim(),
      class_id,
      term.trim(),
      start_date,
      end_date || null,
      status
    ]);

    const selectSQL = `
      SELECT e.id, e.school_id, e.name, e.class_id, e.term, e.start_date, e.end_date, e.status, c.name AS class_name
      FROM exams e
      LEFT JOIN classes c ON c.id = e.class_id
      WHERE e.id = ? AND e.school_id = ?
    `;
    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Exam created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating exam:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create exam',
      data: null
    });
  }
};

/**
 * Get all exams for current school joined with class details
 */
const getExams = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { class_id, status } = req.query;

    let selectSQL = `
      SELECT e.id, e.school_id, e.name, e.class_id, e.term, e.start_date, e.end_date, e.status, c.name AS class_name
      FROM exams e
      LEFT JOIN classes c ON c.id = e.class_id
      WHERE e.school_id = ?
    `;

    const params = [schoolId];

    if (class_id && class_id !== 'all') {
      selectSQL += ` AND e.class_id = ?`;
      params.push(class_id);
    }

    if (status && status !== 'all') {
      selectSQL += ` AND e.status = ?`;
      params.push(status);
    }

    selectSQL += ` ORDER BY e.id DESC`;

    const [rows] = await pool.query(selectSQL, params);

    return res.status(200).json({
      success: true,
      message: 'Exams retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching exams:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch exams',
      data: []
    });
  }
};

/**
 * Create a new subject for a class in current school
 */
const createSubject = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { name, code, class_id, total_marks = 100, pass_marks = 40, is_active = 1 } = req.body;

    if (!name || !class_id || !code) {
      return res.status(400).json({
        success: false,
        message: 'name, code, and class_id are required fields',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO subjects (school_id, name, code, class_id, total_marks, pass_marks, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      name.trim(),
      code.trim().toUpperCase(),
      class_id,
      parseFloat(total_marks),
      parseFloat(pass_marks),
      is_active ? 1 : 0
    ]);

    const selectSQL = `SELECT * FROM subjects WHERE id = ? AND school_id = ?`;
    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Subject created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating subject:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create subject',
      data: null
    });
  }
};

/**
 * Get all active subjects by school_id
 */
const getSubjects = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    const selectSQL = `
      SELECT id, name, code, total_marks, pass_marks
      FROM subjects
      WHERE school_id = ? AND is_active = 1
      ORDER BY name ASC
    `;

    const [rows] = await pool.query(selectSQL, [schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Subjects retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching subjects:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch subjects',
      data: []
    });
  }
};

/**
 * Bulk enter or update exam results for students
 */
const enterResults = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { exam_id, subject_id, results } = req.body;

    const resultsList = Array.isArray(req.body) ? req.body : (results || []);

    if (!resultsList || resultsList.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No results provided for submission',
        data: null
      });
    }

    // Determine target exam_id and subject_id
    const targetExamId = exam_id || resultsList[0]?.exam_id;
    const targetSubjectId = subject_id || resultsList[0]?.subject_id;

    if (!targetExamId || !targetSubjectId) {
      return res.status(400).json({
        success: false,
        message: 'exam_id and subject_id are required',
        data: null
      });
    }

    // Fetch subject to get default total_marks if not provided
    const [subRows] = await pool.query(
      `SELECT total_marks FROM subjects WHERE id = ? AND school_id = ?`,
      [targetSubjectId, schoolId]
    );
    const defaultTotalMarks = subRows[0]?.total_marks || 100;

    const values = [];
    for (const item of resultsList) {
      const studentId = item.student_id;
      const marksObtained = parseFloat(item.marks_obtained) || 0;
      const totalMarks = parseFloat(item.total_marks || defaultTotalMarks) || 100;
      const grade = calculateGrade(marksObtained, totalMarks);
      const remarks = item.remarks || '';

      if (studentId) {
        values.push([
          schoolId,
          studentId,
          targetExamId,
          targetSubjectId,
          marksObtained,
          totalMarks,
          grade,
          remarks
        ]);
      }
    }

    if (values.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid student result entries are required',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO results (school_id, student_id, exam_id, subject_id, marks_obtained, total_marks, grade, remarks)
      VALUES ?
      ON DUPLICATE KEY UPDATE
        marks_obtained = VALUES(marks_obtained),
        total_marks = VALUES(total_marks),
        grade = VALUES(grade),
        remarks = VALUES(remarks)
    `;

    await pool.query(insertSQL, [values]);

    return res.status(200).json({
      success: true,
      message: `${values.length} exam results recorded successfully`,
      data: null
    });
  } catch (error) {
    console.error('Error entering exam results:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to record exam results',
      data: null
    });
  }
};

/**
 * Get all results for a specific exam joined with student and subject information
 */
const getResults = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { examId } = req.params;

    const selectSQL = `
      SELECT 
        r.id,
        r.school_id,
        r.student_id,
        r.exam_id,
        r.subject_id,
        r.marks_obtained,
        r.total_marks,
        r.grade,
        r.remarks,
        s.student_name,
        s.roll_no,
        sub.name AS subject_name,
        sub.code AS subject_code,
        sub.pass_marks
      FROM results r
      JOIN students s ON s.id = r.student_id AND s.school_id = r.school_id
      JOIN subjects sub ON sub.id = r.subject_id AND sub.school_id = r.school_id
      WHERE r.exam_id = ? AND r.school_id = ?
      ORDER BY CAST(s.roll_no AS UNSIGNED) ASC, s.student_name ASC, sub.name ASC
    `;

    const [rows] = await pool.query(selectSQL, [examId, schoolId]);

    // Also fetch exam metadata
    const [examRows] = await pool.query(
      `SELECT e.*, c.name AS class_name FROM exams e LEFT JOIN classes c ON c.id = e.class_id WHERE e.id = ? AND e.school_id = ?`,
      [examId, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: 'Results retrieved successfully',
      data: {
        exam: examRows[0] || null,
        results: rows
      }
    });
  } catch (error) {
    console.error('Error fetching exam results:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch exam results',
      data: null
    });
  }
};

/**
 * Get all exam results for a specific student grouped by exam
 */
const getStudentResult = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { studentId } = req.params;

    const selectSQL = `
      SELECT 
        r.id,
        r.school_id,
        r.student_id,
        r.exam_id,
        r.subject_id,
        r.marks_obtained,
        r.total_marks,
        r.grade,
        r.remarks,
        e.name AS exam_name,
        e.term AS exam_term,
        sub.name AS subject_name,
        sub.code AS subject_code,
        sub.pass_marks
      FROM results r
      JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
      JOIN subjects sub ON sub.id = r.subject_id AND sub.school_id = r.school_id
      WHERE r.student_id = ? AND r.school_id = ?
      ORDER BY e.start_date DESC, sub.name ASC
    `;

    const [rows] = await pool.query(selectSQL, [studentId, schoolId]);

    // Group results by exam_id
    const grouped = {};
    for (const row of rows) {
      if (!grouped[row.exam_id]) {
        grouped[row.exam_id] = {
          exam_id: row.exam_id,
          exam_name: row.exam_name,
          exam_term: row.exam_term,
          subjects: []
        };
      }
      grouped[row.exam_id].subjects.push(row);
    }

    return res.status(200).json({
      success: true,
      message: 'Student exam history retrieved successfully',
      data: Object.values(grouped)
    });
  } catch (error) {
    console.error('Error fetching student exam results:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch student exam results',
      data: []
    });
  }
};

/**
 * Generate full printable report card data for a student and exam
 */
const generateReportCard = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { studentId, examId } = req.params;

    // Fetch student info
    const [studentRows] = await pool.query(
      `SELECT s.*, c.name AS class_name FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND s.school_id = ?`,
      [studentId, schoolId]
    );

    if (!studentRows || studentRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found',
        data: null
      });
    }
    const student = studentRows[0];

    // Fetch exam info
    const [examRows] = await pool.query(
      `SELECT e.*, c.name AS class_name FROM exams e LEFT JOIN classes c ON c.id = e.class_id WHERE e.id = ? AND e.school_id = ?`,
      [examId, schoolId]
    );

    if (!examRows || examRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Exam record not found',
        data: null
      });
    }
    const exam = examRows[0];

    // Fetch subject results
    const selectResultsSQL = `
      SELECT 
        r.id,
        r.marks_obtained,
        r.total_marks,
        r.grade,
        r.remarks,
        sub.id AS subject_id,
        sub.name AS subject_name,
        sub.code AS subject_code,
        sub.pass_marks
      FROM results r
      JOIN subjects sub ON sub.id = r.subject_id AND sub.school_id = r.school_id
      WHERE r.student_id = ? AND r.exam_id = ? AND r.school_id = ?
      ORDER BY sub.name ASC
    `;

    const [results] = await pool.query(selectResultsSQL, [studentId, examId, schoolId]);

    // Calculate totals
    let totalObtained = 0;
    let totalMax = 0;
    let isPassed = true;

    results.forEach((r) => {
      const obtained = parseFloat(r.marks_obtained) || 0;
      const max = parseFloat(r.total_marks) || 100;
      const pass = parseFloat(r.pass_marks) || 40;

      totalObtained += obtained;
      totalMax += max;

      if (obtained < pass) {
        isPassed = false;
      }
    });

    const percentage = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;
    const finalGrade = calculateGrade(totalObtained, totalMax);

    if (percentage < 40) {
      isPassed = false;
    }

    return res.status(200).json({
      success: true,
      message: 'Report card generated successfully',
      data: {
        student,
        exam,
        results,
        summary: {
          total_obtained: totalObtained,
          total_max: totalMax,
          percentage: parseFloat(percentage.toFixed(2)),
          final_grade: finalGrade,
          status: isPassed ? 'PASS' : 'FAIL'
        }
      }
    });
  } catch (error) {
    console.error('Error generating report card:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate report card',
      data: null
    });
  }
};

module.exports = {
  createExam,
  getExams,
  createSubject,
  getSubjects,
  enterResults,
  getResults,
  getStudentResult,
  generateReportCard
};
