// File: backend/controllers/admissionController.js

const pool = require('../config/db');

/**
 * Ensure admissions table exists in MySQL database with date_of_birth column
 */
const ensureAdmissionsTable = async () => {
  try {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS admissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        school_id INT NOT NULL,
        admission_no VARCHAR(50) NOT NULL,
        student_name VARCHAR(255) NOT NULL,
        date_of_birth DATE,
        gender VARCHAR(20),
        religion VARCHAR(50),
        father_name VARCHAR(255) NOT NULL,
        mother_name VARCHAR(255),
        phone VARCHAR(50) NOT NULL,
        emergency_contact VARCHAR(50),
        email VARCHAR(255),
        class_applying VARCHAR(50) NOT NULL,
        previous_school VARCHAR(255),
        previous_class VARCHAR(50),
        address TEXT,
        status ENUM('pending', 'reviewing', 'approved', 'rejected', 'enrolled') DEFAULT 'pending',
        reviewed_by INT,
        approved_by INT,
        applied_by INT,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        reviewed_at TIMESTAMP NULL,
        approved_at TIMESTAMP NULL,
        INDEX (school_id),
        INDEX (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;
    await pool.query(createTableSQL);

    // No extra ALTER needed; table structure confirmed.
  } catch (error) {
    console.error('Error ensuring admissions table exists:', error.message);
  }
};

// Initialize table structure on module load
ensureAdmissionsTable();

/**
 * Helper function to generate auto increment admission number
 * Format: ADM-2025-001
 * @param {number} schoolId - Current school ID
 * @returns {Promise<string>} Generated admission number
 */
const generateAdmissionNumber = async (schoolId) => {
  try {
    const currentYear = new Date().getFullYear();
    const targetSchoolId = schoolId || 1;
    const prefix = `ADM-S${targetSchoolId}-${currentYear}-`;

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM admissions
      WHERE school_id = ? AND (admission_no LIKE ? OR admission_no LIKE ?)
    `;
    const [rows] = await pool.query(countQuery, [targetSchoolId, `${prefix}%`, `ADM-${currentYear}-%`]);
    const sequence = (rows[0]?.total || 0) + 1;
    const paddedSequence = String(sequence).padStart(3, '0');

    return `${prefix}${paddedSequence}`;
  } catch (error) {
    console.error('Error generating admission number:', error.message);
    const fallbackRandom = Math.floor(100 + Math.random() * 900);
    return `ADM-S${schoolId || 1}-${new Date().getFullYear()}-${fallbackRandom}`;
  }
};

/**
 * Create a new student admission record
 * @param {Object} req - Express request object containing admission form data
 * @param {Object} res - Express response object
 */
const createAdmission = async (req, res) => {
  try {
    const schoolId = req.user.school_id || 1;
    
    // Extract fields using exact database column names
    const {
      student_name,
      date_of_birth,
      gender,
      religion,
      father_name,
      mother_name,
      phone,
      emergency_contact,
      email,
      class_applying,
      previous_school,
      previous_class,
      address,
    } = req.body;

    const studentDateOfBirth = date_of_birth || null;

    // Validate required fields
    if (!student_name || !father_name || !phone || !class_applying) {
      return res.status(400).json({
        success: false,
        message: 'Student name, father name, phone, and class applying are required fields',
        data: null,
      });
    }

    // Auto generate admission number
    const admissionNo = await generateAdmissionNumber(schoolId);

    const insertSQL = `
      INSERT INTO admissions (
        school_id, admission_no, student_name, date_of_birth, gender, religion,
        father_name, mother_name, phone, emergency_contact, email, class_applying,
        previous_school, previous_class, address, applied_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `;

    const values = [
      schoolId,
      admissionNo,
      student_name,
      studentDateOfBirth,
      gender || null,
      religion || null,
      father_name,
      mother_name || null,
      phone,
      emergency_contact || null,
      email || null,
      class_applying,
      previous_school || null,
      previous_class || null,
      address || null,
      req.user.id,
    ];

    const [result] = await pool.query(insertSQL, values);

    // Fetch newly created record
    const [newRecord] = await pool.query(
      `SELECT * FROM admissions WHERE id = ? AND school_id = ? LIMIT 1`,
      [result.insertId, schoolId]
    );

    return res.status(201).json({
      success: true,
      message: 'Admission application created successfully',
      data: newRecord[0] || { id: result.insertId, admission_no: admissionNo },
    });
  } catch (error) {
    console.error('Error creating admission:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create admission application',
      data: null,
    });
  }
};

/**
 * Get list of all admissions filtered by school_id, status, and search query with pagination
 * @param {Object} req - Express request object containing query params (status, search, page, limit)
 * @param {Object} res - Express response object
 */
const getAllAdmissions = async (req, res) => {
  try {
    const schoolId = req.user.school_id || 1;
    const { status, search, page = 1, limit = 10 } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const offset = (pageNum - 1) * limitNum;

    // Build dynamic SQL query
    let whereConditions = ['school_id = ?'];
    let queryParams = [schoolId];

    if (status && status !== 'all') {
      whereConditions.push('status = ?');
      queryParams.push(status);
    }

    if (search && search.trim() !== '') {
      whereConditions.push('(student_name LIKE ? OR father_name LIKE ? OR admission_no LIKE ?)');
      const searchTerm = `%${search.trim()}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    const whereClause = whereConditions.join(' AND ');

    // Get total count for pagination metadata
    const countSQL = `SELECT COUNT(*) AS total FROM admissions WHERE ${whereClause}`;
    const [countRows] = await pool.query(countSQL, queryParams);
    const totalRecords = countRows[0]?.total || 0;
    const totalPages = Math.ceil(totalRecords / limitNum);

    // Fetch paginated admissions data
    const dataSQL = `
      SELECT 
        id, school_id, admission_no, student_name, date_of_birth, gender, religion,
        father_name, mother_name, phone, emergency_contact, email, class_applying,
        previous_school, previous_class, address, status, reviewed_by, approved_by,
        applied_by, applied_at, reviewed_at, approved_at
      FROM admissions 
      WHERE ${whereClause} 
      ORDER BY id DESC 
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(dataSQL, [...queryParams, limitNum, offset]);

    return res.status(200).json({
      success: true,
      message: 'Admissions list retrieved successfully',
      data: {
        admissions: rows,
        pagination: {
          totalRecords,
          totalPages,
          currentPage: pageNum,
          limit: limitNum,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching admissions:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve admissions list',
      data: null,
    });
  }
};

/**
 * Get single admission details by admission ID
 * @param {Object} req - Express request object containing req.params.id
 * @param {Object} res - Express response object
 */
const getAdmissionById = async (req, res) => {
  try {
    const schoolId = req.user.school_id || 1;
    const admissionId = req.params.id;

    const query = `
      SELECT * FROM admissions 
      WHERE id = ? AND school_id = ? 
      LIMIT 1
    `;
    const [rows] = await pool.query(query, [admissionId, schoolId]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Admission record not found',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Admission details retrieved successfully',
      data: rows[0],
    });
  } catch (error) {
    console.error('Error fetching admission by ID:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve admission details',
      data: null,
    });
  }
};

/**
 * Update status of an admission application
 * @param {Object} req - Express request object containing req.params.id and req.body.status
 * @param {Object} res - Express response object
 */
const updateAdmissionStatus = async (req, res) => {
  try {
    const schoolId = req.user.school_id || 1;
    const admissionId = req.params.id;
    const userId = req.user.id;
    const { status } = req.body;

    const validStatuses = ['pending', 'reviewing', 'approved', 'rejected', 'enrolled'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
        data: null,
      });
    }

    let updateSQL = '';
    let queryParams = [];

    if (status === 'approved' || status === 'enrolled') {
      updateSQL = `
        UPDATE admissions 
        SET status = ?, approved_by = ?, approved_at = CURRENT_TIMESTAMP 
        WHERE id = ? AND school_id = ?
      `;
      queryParams = [status, userId, admissionId, schoolId];
    } else if (status === 'reviewing') {
      updateSQL = `
        UPDATE admissions 
        SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP 
        WHERE id = ? AND school_id = ?
      `;
      queryParams = [status, userId, admissionId, schoolId];
    } else {
      updateSQL = `
        UPDATE admissions 
        SET status = ? 
        WHERE id = ? AND school_id = ?
      `;
      queryParams = [status, admissionId, schoolId];
    }

    const [result] = await pool.query(updateSQL, queryParams);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Admission record not found or no changes made',
        data: null,
      });
    }

    const [updatedRows] = await pool.query(
      `SELECT * FROM admissions WHERE id = ? AND school_id = ? LIMIT 1`,
      [admissionId, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: `Admission status updated to ${status}`,
      data: updatedRows[0],
    });
  } catch (error) {
    console.error('Error updating admission status:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update admission status',
      data: null,
    });
  }
};

/**
 * Soft delete an admission application by marking status as rejected
 * @param {Object} req - Express request object containing req.params.id
 * @param {Object} res - Express response object
 */
const deleteAdmission = async (req, res) => {
  try {
    const schoolId = req.user.school_id || 1;
    const admissionId = req.params.id;

    const updateSQL = `
      UPDATE admissions 
      SET status = 'rejected' 
      WHERE id = ? AND school_id = ?
    `;
    const [result] = await pool.query(updateSQL, [admissionId, schoolId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Admission record not found',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Admission record soft deleted (marked as rejected)',
      data: { id: admissionId },
    });
  } catch (error) {
    console.error('Error deleting admission:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete admission record',
      data: null,
    });
  }
};

module.exports = {
  createAdmission,
  getAllAdmissions,
  getAdmissionById,
  updateAdmissionStatus,
  deleteAdmission,
};
