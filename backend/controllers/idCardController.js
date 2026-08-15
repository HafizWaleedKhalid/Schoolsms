// File: backend/controllers/idCardController.js

const pool = require('../config/db');

/**
 * Get school details helper
 * Fetches school settings or returns standard default fallback values
 */
const getSchoolData = async (schoolId) => {
  try {
    const [rows] = await pool.query('SELECT * FROM schools WHERE id = ?', [schoolId]);
    if (rows.length > 0) {
      const s = rows[0];
      return {
        id: s.id,
        name: s.name || 'School Management Information System',
        tagline: s.tagline || 'Excellence in Education',
        logo: s.logo || '/logo192.png',
        address: s.address || 'Main Campus, Academic Hub',
        phone: s.phone || '+92-300-1234567',
        email: s.email || 'info@school.edu.pk',
        website: s.website || 'www.school.edu.pk',
        primary_color: s.primary_color || '#4f46e5',
        secondary_color: s.secondary_color || '#1e1b4b',
        session_year: s.session_year ? `${s.session_year}-${parseInt(s.session_year) + 1}` : `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
      };
    }
  } catch (err) {
    console.error('Error fetching school details:', err.message);
  }

  return {
    id: schoolId || 1,
    name: 'School Management Information System',
    tagline: 'Excellence in Education',
    logo: '/logo192.png',
    address: 'Main Campus, Academic Hub',
    phone: '+92-300-1234567',
    email: 'info@school.edu.pk',
    website: 'www.school.edu.pk',
    primary_color: '#4f46e5',
    secondary_color: '#1e1b4b',
    session_year: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
  };
};

/**
 * Generate single student ID Card payload
 * GET /api/v1/idcards/:studentId
 */
const generateIDCard = async (req, res) => {
  try {
    const { studentId } = req.params;
    const schoolId = req.user?.school_id || 1;

    // Query student record with school_id constraint
    const [students] = await pool.query(
      `SELECT id, student_id, student_name, father_name, mother_name, phone, emergency_contact,
              class_id, section, roll_no, gender, date_of_birth, blood_group, photo, status, created_at
       FROM students
       WHERE (id = ? OR student_id = ?) AND school_id = ?`,
      [studentId, studentId, schoolId]
    );

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for ID Card generation',
        data: null
      });
    }

    const schoolData = await getSchoolData(schoolId);
    const student = students[0];

    return res.status(200).json({
      success: true,
      message: 'ID Card data generated successfully',
      data: {
        school: schoolData,
        student
      }
    });
  } catch (error) {
    console.error('Error generating single ID Card:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate ID Card',
      error: error.message
    });
  }
};

/**
 * Generate bulk ID Cards payload for an entire class
 * GET /api/v1/idcards/class/:classId
 */
const generateBulkIDCards = async (req, res) => {
  try {
    const { classId } = req.params;
    const schoolId = req.user?.school_id || 1;

    let query = `
      SELECT id, student_id, student_name, father_name, mother_name, phone, emergency_contact,
             class_id, section, roll_no, gender, date_of_birth, blood_group, photo, status, created_at
      FROM students
      WHERE school_id = ? AND status = 'active'
    `;
    const params = [schoolId];

    if (classId && classId !== 'all') {
      const rawClass = String(classId).replace(/class\s*/i, '').trim();
      query += ' AND (class_id = ? OR class_id = ? OR class_id = ?)';
      params.push(classId, rawClass, `Class ${rawClass}`);
    }

    query += ' ORDER BY class_id ASC, section ASC, roll_no ASC, student_name ASC';

    const [students] = await pool.query(query, params);
    const schoolData = await getSchoolData(schoolId);

    return res.status(200).json({
      success: true,
      message: `Bulk ID Cards generated for ${students.length} students`,
      data: {
        school: schoolData,
        total: students.length,
        students
      }
    });
  } catch (error) {
    console.error('Error generating bulk ID Cards:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate bulk ID Cards',
      error: error.message
    });
  }
};

module.exports = {
  generateIDCard,
  generateBulkIDCards
};
