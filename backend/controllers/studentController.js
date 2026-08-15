// File: backend/controllers/studentController.js

const pool = require('../config/db');

/**
 * Helper function to ensure students database table exists
 * Creates students table with appropriate schema and indexes if missing
 */
const ensureStudentsTable = async () => {
  try {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS students (
        id INT AUTO_INCREMENT PRIMARY KEY,
        school_id INT NOT NULL,
        student_id VARCHAR(50) NOT NULL,
        student_name VARCHAR(255) NOT NULL,
        date_of_birth DATE,
        gender VARCHAR(20),
        religion VARCHAR(50),
        blood_group VARCHAR(20),
        father_name VARCHAR(255) NOT NULL,
        mother_name VARCHAR(255),
        phone VARCHAR(50) NOT NULL,
        email VARCHAR(255),
        emergency_contact VARCHAR(50),
        class_id VARCHAR(50) NOT NULL,
        section VARCHAR(50),
        roll_no VARCHAR(50),
        join_date DATE,
        address TEXT,
        city VARCHAR(100),
        status ENUM('active', 'inactive', 'transferred', 'graduated') DEFAULT 'active',
        reason_for_transfer TEXT,
        date_of_leaving DATE,
        photo VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX (school_id),
        INDEX (status),
        INDEX (class_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;
    await pool.query(createTableSQL);
  } catch (error) {
    console.error('Error ensuring students table exists:', error.message);
  }
};

// Initialize table on module import
ensureStudentsTable();

/**
 * Auto-generate student ID formatted as S1-26-001 for given school
 * @param {number} schoolId - Current school ID
 * @returns {Promise<string>} Generated student ID
 */
const generateStudentId = async (schoolId) => {
  try {
    const currentYearShort = new Date().getFullYear().toString().slice(-2);
    const targetSchoolId = schoolId || 1;
    const prefix = `S${targetSchoolId}-${currentYearShort}-`;

    const countQuery = `
      SELECT COUNT(*) as total 
      FROM students 
      WHERE school_id = ? AND student_id LIKE ?
    `;
    const [rows] = await pool.query(countQuery, [targetSchoolId, `${prefix}%`]);
    const nextNum = (rows[0]?.total || 0) + 1;
    const paddedIndex = String(nextNum).padStart(3, '0');

    return `${prefix}${paddedIndex}`;
  } catch (error) {
    console.error('Error generating student ID:', error.message);
    throw error;
  }
};

/**
 * Create a new student record in database
 * Filtered by school_id from authenticated user
 */
const createStudent = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || req.body.school_id || 1;
    const {
      student_name,
      date_of_birth,
      gender,
      religion,
      blood_group,
      father_name,
      mother_name,
      phone,
      email,
      emergency_contact,
      class_id,
      section,
      roll_no,
      join_date,
      address,
      city,
      photo,
      photo_url
    } = req.body;

    if (!student_name || !father_name || !phone || !class_id) {
      return res.status(400).json({
        success: false,
        message: 'Missing required student fields: student_name, father_name, phone, class_id',
        data: null
      });
    }

    const studentIdStr = await generateStudentId(schoolId);
    const photoValue = photo || photo_url || '';

    const insertSQL = `
      INSERT INTO students (
        school_id, student_id, student_name, date_of_birth, gender, religion,
        blood_group, father_name, mother_name, phone, email, emergency_contact,
        class_id, section, roll_no, join_date, address, city, photo, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `;

    const values = [
      schoolId,
      studentIdStr,
      student_name,
      date_of_birth || null,
      gender || 'Other',
      religion || '',
      blood_group || '',
      father_name,
      mother_name || '',
      phone,
      email || '',
      emergency_contact || '',
      class_id,
      section || '',
      roll_no || '',
      join_date || new Date().toISOString().split('T')[0],
      address || '',
      city || '',
      photoValue
    ];

    const [result] = await pool.query(insertSQL, values);

    const selectSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [newStudent] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Student registered successfully',
      data: newStudent[0]
    });
  } catch (error) {
    console.error('Error creating student:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create student',
      data: null
    });
  }
};

/**
 * Fetch all students filtered by school_id with search, filter, and pagination
 */
const getAllStudents = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      search,
      class_id,
      status,
      gender,
      page = 1,
      limit = 10
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const offset = (pageNum - 1) * limitNum;

    let querySQL = `SELECT * FROM students WHERE school_id = ?`;
    let countSQL = `SELECT COUNT(*) as total FROM students WHERE school_id = ?`;
    const queryParams = [schoolId];
    const countParams = [schoolId];

    // Search by student name or father name
    if (search && search.trim() !== '') {
      const searchPattern = `%${search.trim()}%`;
      querySQL += ` AND (student_name LIKE ? OR father_name LIKE ? OR student_id LIKE ?)`;
      countSQL += ` AND (student_name LIKE ? OR father_name LIKE ? OR student_id LIKE ?)`;
      queryParams.push(searchPattern, searchPattern, searchPattern);
      countParams.push(searchPattern, searchPattern, searchPattern);
    }

    // Filter by class_id
    if (class_id && class_id !== 'all') {
      const rawClass = String(class_id).replace(/class\s*/i, '').trim();
      querySQL += ` AND (class_id = ? OR class_id = ? OR class_id = ?)`;
      countSQL += ` AND (class_id = ? OR class_id = ? OR class_id = ?)`;
      queryParams.push(class_id, rawClass, `Class ${rawClass}`);
      countParams.push(class_id, rawClass, `Class ${rawClass}`);
    }

    // Filter by status
    if (status && status !== 'all') {
      querySQL += ` AND status = ?`;
      countSQL += ` AND status = ?`;
      queryParams.push(status);
      countParams.push(status);
    }

    // Filter by gender
    if (gender && gender !== 'all') {
      querySQL += ` AND gender = ?`;
      countSQL += ` AND gender = ?`;
      queryParams.push(gender);
      countParams.push(gender);
    }

    querySQL += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
    queryParams.push(limitNum, offset);

    const [rows] = await pool.query(querySQL, queryParams);
    const [countRows] = await pool.query(countSQL, countParams);

    const total = countRows[0]?.total || 0;
    const totalPages = Math.ceil(total / limitNum) || 1;

    return res.status(200).json({
      success: true,
      message: 'Students fetched successfully',
      data: rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching students:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch students',
      data: []
    });
  }
};

/**
 * Fetch a single student record by ID and school_id
 */
const getStudentById = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const querySQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [rows] = await pool.query(querySQL, [id, schoolId]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Student details retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching student by ID:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve student details',
      data: null
    });
  }
};

/**
 * Update student information by ID and school_id
 */
const updateStudent = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;
    const {
      student_name,
      date_of_birth,
      gender,
      religion,
      blood_group,
      father_name,
      mother_name,
      phone,
      email,
      emergency_contact,
      class_id,
      section,
      roll_no,
      join_date,
      address,
      city,
      status,
      photo,
      photo_url
    } = req.body;

    const checkSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [existing] = await pool.query(checkSQL, [id, schoolId]);

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found to update',
        data: null
      });
    }

    const photoValue = photo || photo_url;

    const updateSQL = `
      UPDATE students SET
        student_name = COALESCE(?, student_name),
        date_of_birth = COALESCE(?, date_of_birth),
        gender = COALESCE(?, gender),
        religion = COALESCE(?, religion),
        blood_group = COALESCE(?, blood_group),
        father_name = COALESCE(?, father_name),
        mother_name = COALESCE(?, mother_name),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        emergency_contact = COALESCE(?, emergency_contact),
        class_id = COALESCE(?, class_id),
        section = COALESCE(?, section),
        roll_no = COALESCE(?, roll_no),
        join_date = COALESCE(?, join_date),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        status = COALESCE(?, status),
        photo = COALESCE(?, photo)
      WHERE id = ? AND school_id = ?
    `;

    await pool.query(updateSQL, [
      student_name,
      date_of_birth,
      gender,
      religion,
      blood_group,
      father_name,
      mother_name,
      phone,
      email,
      emergency_contact,
      class_id,
      section,
      roll_no,
      join_date,
      address,
      city,
      status,
      photoValue,
      id,
      schoolId
    ]);

    const [updatedRows] = await pool.query(checkSQL, [id, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Student updated successfully',
      data: updatedRows[0]
    });
  } catch (error) {
    console.error('Error updating student:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update student',
      data: null
    });
  }
};

/**
 * Soft delete student by changing status to 'inactive'
 */
const deleteStudent = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const updateSQL = `UPDATE students SET status = 'inactive' WHERE id = ? AND school_id = ?`;
    const [result] = await pool.query(updateSQL, [id, schoolId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found or already deleted',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Student status updated to inactive successfully',
      data: { id, status: 'inactive' }
    });
  } catch (error) {
    console.error('Error deleting student:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete student',
      data: null
    });
  }
};

/**
 * Promote student to a new class
 */
const promoteStudent = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;
    const { new_class_id, section, roll_no } = req.body;

    if (!new_class_id) {
      return res.status(400).json({
        success: false,
        message: 'New class_id is required for promotion',
        data: null
      });
    }

    const updateSQL = `
      UPDATE students 
      SET class_id = ?, section = COALESCE(?, section), roll_no = COALESCE(?, roll_no) 
      WHERE id = ? AND school_id = ?
    `;
    const [result] = await pool.query(updateSQL, [new_class_id, section, roll_no, id, schoolId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for promotion',
        data: null
      });
    }

    const selectSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [updatedStudent] = await pool.query(selectSQL, [id, schoolId]);

    return res.status(200).json({
      success: true,
      message: `Student promoted to Class ${new_class_id} successfully`,
      data: updatedStudent[0]
    });
  } catch (error) {
    console.error('Error promoting student:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to promote student',
      data: null
    });
  }
};

/**
 * Transfer student and set status to 'transferred' with leaving details
 */
const transferStudent = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;
    const { reason_for_transfer, date_of_leaving } = req.body;

    const leavingDate = date_of_leaving || new Date().toISOString().split('T')[0];

    const updateSQL = `
      UPDATE students 
      SET status = 'transferred', reason_for_transfer = ?, date_of_leaving = ? 
      WHERE id = ? AND school_id = ?
    `;
    const [result] = await pool.query(updateSQL, [
      reason_for_transfer || 'Transferred to another institution',
      leavingDate,
      id,
      schoolId
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for transfer',
        data: null
      });
    }

    const selectSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [updatedStudent] = await pool.query(selectSQL, [id, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Student marked as transferred successfully',
      data: updatedStudent[0]
    });
  } catch (error) {
    console.error('Error transferring student:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to transfer student',
      data: null
    });
  }
};

/**
 * Generate admission receipt details for printable format
 */
const generateAdmissionReceipt = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const selectSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [rows] = await pool.query(selectSQL, [id, schoolId]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for receipt',
        data: null
      });
    }

    const student = rows[0];

    // Fetch dynamic school metadata from schools table
    const [schoolRows] = await pool.query(`SELECT * FROM schools WHERE id = ?`, [schoolId]);
    const schoolObj = schoolRows[0] || {};

    const receiptData = {
      receipt_no: `REC-${new Date().getFullYear()}-${student.id}`,
      issue_date: new Date().toISOString().split('T')[0],
      school: {
        name: schoolObj.name || 'School Portal',
        address: schoolObj.address || 'Main Campus Address',
        contact: `${schoolObj.phone || ''} ${schoolObj.email || ''}`.trim() || 'Official School Desk',
        logo_text: schoolObj.name ? schoolObj.name.toUpperCase() : 'SCHOOL PORTAL'
      },
      student: {
        id: student.id,
        student_id: student.student_id,
        student_name: student.student_name,
        father_name: student.father_name,
        mother_name: student.mother_name,
        class_id: student.class_id,
        section: student.section,
        roll_no: student.roll_no,
        join_date: student.join_date,
        phone: student.phone,
        status: student.status
      }
    };

    return res.status(200).json({
      success: true,
      message: 'Admission receipt generated successfully',
      data: receiptData
    });
  } catch (error) {
    console.error('Error generating admission receipt:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate admission receipt',
      data: null
    });
  }
};

/**
 * Generate Transfer Certificate (TC) details
 */
const generateTC = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const selectSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [rows] = await pool.query(selectSQL, [id, schoolId]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for TC generation',
        data: null
      });
    }

    const student = rows[0];

    // Fetch dynamic school metadata from schools table
    const [schoolRows] = await pool.query(`SELECT * FROM schools WHERE id = ?`, [schoolId]);
    const schoolObj = schoolRows[0] || {};

    const tcData = {
      tc_no: `TC-${new Date().getFullYear()}-${String(student.id).padStart(4, '0')}`,
      issue_date: new Date().toISOString().split('T')[0],
      school: {
        name: schoolObj.name || 'School Portal',
        affiliation_no: schoolObj.license_key || 'AFF-OFFICIAL',
        address: schoolObj.address || 'Main Campus Address',
        principal_name: schoolObj.principal_name || 'Principal',
        logo_text: schoolObj.name ? schoolObj.name.toUpperCase() : 'SCHOOL PORTAL'
      },
      student: {
        id: student.id,
        student_id: student.student_id,
        student_name: student.student_name,
        father_name: student.father_name,
        mother_name: student.mother_name,
        date_of_birth: student.date_of_birth,
        gender: student.gender,
        class_at_leaving: student.class_id,
        date_of_joining: student.join_date,
        date_of_leaving: student.date_of_leaving || new Date().toISOString().split('T')[0],
        reason_for_transfer: student.reason_for_transfer || 'Personal reasons / Family relocation',
        conduct: 'Good',
        status: student.status
      }
    };

    return res.status(200).json({
      success: true,
      message: 'Transfer Certificate generated successfully',
      data: tcData
    });
  } catch (error) {
    console.error('Error generating Transfer Certificate:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate Transfer Certificate',
      data: null
    });
  }
};

const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure Multer Storage for Student Photos (/uploads/students/)
const studentPhotoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/students';
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `student-${req.params.id || Date.now()}-${Date.now()}${ext}`);
  }
});

const uploadStudentPhotoMiddleware = multer({
  storage: studentPhotoStorage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB Limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, and PNG image files are allowed'), false);
    }
  }
}).single('photo');

/**
 * Controller to upload student photo
 * POST /api/v1/students/:id/photo
 */
const uploadStudentPhoto = async (req, res) => {
  uploadStudentPhotoMiddleware(req, res, async (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || 'File upload failed'
      });
    }

    try {
      const { id } = req.params;
      const schoolId = req.user?.school_id || 1;

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No photo file provided'
        });
      }

      const photoUrl = `/uploads/students/${req.file.filename}`;

      // Update photo column in students table
      const [result] = await pool.query(
        'UPDATE students SET photo = ? WHERE id = ? AND school_id = ?',
        [photoUrl, id, schoolId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: 'Student not found or unauthorized'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Student photo uploaded successfully',
        data: {
          id: parseInt(id),
          photo: photoUrl
        }
      });
    } catch (error) {
      console.error('Error in uploadStudentPhoto:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to upload student photo',
        error: error.message
      });
    }
  });
};

module.exports = {
  createStudent,
  getAllStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  promoteStudent,
  transferStudent,
  generateAdmissionReceipt,
  generateTC,
  uploadStudentPhoto
};
