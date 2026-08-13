// File: backend/controllers/staffController.js

const pool = require('../config/db');

/**
 * Generate auto-increment staff ID formatted as STF-2026-001
 * @param {number} schoolId - Current school ID
 * @returns {Promise<string>} Generated staff ID
 */
const generateStaffId = async (schoolId) => {
  try {
    const currentYear = new Date().getFullYear();
    const targetSchoolId = schoolId || 1;
    const prefix = `STF-S${targetSchoolId}-${currentYear}-`;

    const countQuery = `
      SELECT COUNT(*) as total 
      FROM staff s
      WHERE s.school_id = ? AND (s.staff_id LIKE ? OR s.staff_id LIKE ?)
    `;
    const [rows] = await pool.query(countQuery, [targetSchoolId, `${prefix}%`, `STF-${currentYear}-%`]);
    const nextNum = (rows[0]?.total || 0) + 1;
    const paddedIndex = String(nextNum).padStart(3, '0');

    return `${prefix}${paddedIndex}`;
  } catch (error) {
    console.error('Error generating staff ID:', error.message);
    const fallbackRandom = Math.floor(100 + Math.random() * 900);
    return `STF-S${schoolId || 1}-${new Date().getFullYear()}-${fallbackRandom}`;
  }
};

/**
 * Create a new staff record in current school
 */
const createStaff = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      name,
      father_name,
      cnic,
      designation,
      department,
      qualification,
      experience_years,
      join_date,
      salary = 0,
      phone,
      email,
      address,
      gender,
      blood_group,
      status = 'active'
    } = req.body;

    if (!name || !designation || !phone) {
      return res.status(400).json({
        success: false,
        message: 'name, designation, and phone are required fields',
        data: null
      });
    }

    const staffId = await generateStaffId(schoolId);

    const insertSQL = `
      INSERT INTO staff (
        school_id, staff_id, name, father_name, cnic, designation,
        department, qualification, experience_years, join_date,
        salary, phone, email, address, gender, blood_group, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      schoolId,
      staffId,
      name.trim(),
      father_name ? father_name.trim() : '',
      cnic ? cnic.trim() : '',
      designation.trim(),
      department ? department.trim() : 'General',
      qualification ? qualification.trim() : '',
      experience_years ? parseInt(experience_years, 10) : 0,
      join_date || new Date().toISOString().split('T')[0],
      parseFloat(salary) || 0,
      phone.trim(),
      email ? email.trim() : '',
      address ? address.trim() : '',
      gender || 'male',
      blood_group || 'O+',
      status
    ];

    const [result] = await pool.query(insertSQL, values);

    const selectSQL = `SELECT s.* FROM staff s WHERE s.id = ? AND s.school_id = ?`;
    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Staff member created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating staff:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create staff member',
      data: null
    });
  }
};

/**
 * Fetch paginated list of staff members with search and filtering
 */
const getAllStaff = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      search,
      department,
      status,
      page = 1,
      limit = 10
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const offset = (pageNum - 1) * limitNum;

    let selectSQL = `
      SELECT s.* 
      FROM staff s 
      WHERE s.school_id = ?
    `;

    let countSQL = `
      SELECT COUNT(*) AS total 
      FROM staff s 
      WHERE s.school_id = ?
    `;

    const queryParams = [schoolId];
    const countParams = [schoolId];

    if (department && department !== 'all') {
      selectSQL += ` AND s.department = ?`;
      countSQL += ` AND s.department = ?`;
      queryParams.push(department);
      countParams.push(department);
    }

    if (status && status !== 'all') {
      selectSQL += ` AND s.status = ?`;
      countSQL += ` AND s.status = ?`;
      queryParams.push(status);
      countParams.push(status);
    }

    if (search && search.trim() !== '') {
      const searchPattern = `%${search.trim()}%`;
      selectSQL += ` AND (s.name LIKE ? OR s.designation LIKE ? OR s.staff_id LIKE ? OR s.phone LIKE ?)`;
      countSQL += ` AND (s.name LIKE ? OR s.designation LIKE ? OR s.staff_id LIKE ? OR s.phone LIKE ?)`;
      queryParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
      countParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    selectSQL += ` ORDER BY s.id DESC LIMIT ? OFFSET ?`;
    queryParams.push(limitNum, offset);

    const [rows] = await pool.query(selectSQL, queryParams);
    const [countRows] = await pool.query(countSQL, countParams);

    const total = countRows[0]?.total || 0;
    const totalPages = Math.ceil(total / limitNum) || 1;

    return res.status(200).json({
      success: true,
      message: 'Staff list retrieved successfully',
      data: rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching staff list:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch staff list',
      data: []
    });
  }
};

/**
 * Fetch a single staff record by ID
 */
const getStaffById = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const selectSQL = `SELECT s.* FROM staff s WHERE s.id = ? AND s.school_id = ?`;
    const [rows] = await pool.query(selectSQL, [id, schoolId]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff record not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Staff record retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching staff by ID:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch staff record',
      data: null
    });
  }
};

/**
 * Update an existing staff record
 */
const updateStaff = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;
    const {
      name,
      father_name,
      cnic,
      designation,
      department,
      qualification,
      experience_years,
      join_date,
      salary,
      phone,
      email,
      address,
      gender,
      blood_group,
      status
    } = req.body;

    const checkSQL = `SELECT s.id FROM staff s WHERE s.id = ? AND s.school_id = ?`;
    const [existing] = await pool.query(checkSQL, [id, schoolId]);

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff record not found',
        data: null
      });
    }

    const updateSQL = `
      UPDATE staff SET
        name = ?,
        father_name = ?,
        cnic = ?,
        designation = ?,
        department = ?,
        qualification = ?,
        experience_years = ?,
        join_date = ?,
        salary = ?,
        phone = ?,
        email = ?,
        address = ?,
        gender = ?,
        blood_group = ?,
        status = ?
      WHERE id = ? AND school_id = ?
    `;

    const values = [
      name ? name.trim() : '',
      father_name ? father_name.trim() : '',
      cnic ? cnic.trim() : '',
      designation ? designation.trim() : '',
      department ? department.trim() : '',
      qualification ? qualification.trim() : '',
      experience_years ? parseInt(experience_years, 10) : 0,
      join_date,
      parseFloat(salary) || 0,
      phone ? phone.trim() : '',
      email ? email.trim() : '',
      address ? address.trim() : '',
      gender || 'male',
      blood_group || 'O+',
      status || 'active',
      id,
      schoolId
    ];

    await pool.query(updateSQL, values);

    const selectSQL = `SELECT s.* FROM staff s WHERE s.id = ? AND s.school_id = ?`;
    const [updatedRows] = await pool.query(selectSQL, [id, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Staff record updated successfully',
      data: updatedRows[0]
    });
  } catch (error) {
    console.error('Error updating staff:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update staff record',
      data: null
    });
  }
};

/**
 * Soft delete a staff record by marking status = inactive
 */
const deleteStaff = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const updateSQL = `UPDATE staff s SET s.status = 'inactive' WHERE s.id = ? AND s.school_id = ?`;
    const [result] = await pool.query(updateSQL, [id, schoolId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff record not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Staff record marked as inactive successfully',
      data: null
    });
  } catch (error) {
    console.error('Error deleting staff:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to deactivate staff record',
      data: null
    });
  }
};

/**
 * Create a leave request for a staff member
 */
const createLeave = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { staff_id, leave_type = 'casual', from_date, to_date, reason, status = 'pending' } = req.body;

    if (!staff_id || !from_date || !to_date) {
      return res.status(400).json({
        success: false,
        message: 'staff_id, from_date, and to_date are required fields',
        data: null
      });
    }

    const start = new Date(from_date);
    const end = new Date(to_date);
    const timeDiff = end.getTime() - start.getTime();
    const days = Math.max(Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1, 1);

    const insertSQL = `
      INSERT INTO staff_leaves (
        school_id, staff_id, leave_type, from_date, to_date, days, reason, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      staff_id,
      leave_type,
      from_date,
      to_date,
      days,
      reason || '',
      status
    ]);

    const selectSQL = `
      SELECT l.*, s.name, s.staff_id AS staff_code
      FROM staff_leaves l
      JOIN staff s ON s.id = l.staff_id AND s.school_id = l.school_id
      WHERE l.id = ? AND l.school_id = ?
    `;

    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Leave application submitted successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating leave application:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit leave application',
      data: null
    });
  }
};

/**
 * Fetch staff leave requests filtered by staff_id or status
 */
const getLeaves = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { staff_id, status } = req.query;

    let selectSQL = `
      SELECT l.*, s.name, s.staff_id AS staff_code, s.designation, s.department
      FROM staff_leaves l
      JOIN staff s ON s.id = l.staff_id AND s.school_id = l.school_id
      WHERE l.school_id = ?
    `;

    const params = [schoolId];

    if (staff_id && staff_id !== 'all') {
      selectSQL += ` AND l.staff_id = ?`;
      params.push(staff_id);
    }

    if (status && status !== 'all') {
      selectSQL += ` AND l.status = ?`;
      params.push(status);
    }

    selectSQL += ` ORDER BY l.id DESC`;

    const [rows] = await pool.query(selectSQL, params);

    return res.status(200).json({
      success: true,
      message: 'Staff leaves retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching staff leaves:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch staff leaves',
      data: []
    });
  }
};

/**
 * Approve or reject a staff leave request
 */
const updateLeaveStatus = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Valid status (approved, rejected, pending) is required',
        data: null
      });
    }

    const updateSQL = `
      UPDATE staff_leaves l
      SET l.status = ?, l.approved_by = ?
      WHERE l.id = ? AND l.school_id = ?
    `;

    await pool.query(updateSQL, [status, userId, id, schoolId]);

    const selectSQL = `
      SELECT l.*, s.name, s.staff_id AS staff_code
      FROM staff_leaves l
      JOIN staff s ON s.id = l.staff_id AND s.school_id = l.school_id
      WHERE l.id = ? AND l.school_id = ?
    `;

    const [rows] = await pool.query(selectSQL, [id, schoolId]);

    return res.status(200).json({
      success: true,
      message: `Leave request ${status} successfully`,
      data: rows[0]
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

/**
 * Generate monthly payroll for a staff member with duplicate month/year check
 */
const generatePayroll = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      staff_id,
      month,
      year,
      basic_salary = 0,
      allowances = 0,
      deductions = 0,
      payment_date,
      payment_method = 'bank_transfer',
      status = 'paid'
    } = req.body;

    if (!staff_id || !month || !year) {
      return res.status(400).json({
        success: false,
        message: 'staff_id, month, and year are required fields',
        data: null
      });
    }

    const m = parseInt(month, 10);
    const y = parseInt(year, 10);

    // Check duplicate payroll record
    const checkSQL = `
      SELECT p.id 
      FROM payroll p 
      WHERE p.staff_id = ? AND p.month = ? AND p.year = ? AND p.school_id = ?
    `;
    const [existing] = await pool.query(checkSQL, [staff_id, m, y, schoolId]);

    if (existing && existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Payroll for this staff member for the specified month and year already exists.',
        data: null
      });
    }

    const basic = parseFloat(basic_salary) || 0;
    const allow = parseFloat(allowances) || 0;
    const deduct = parseFloat(deductions) || 0;
    const netSalary = Math.max(basic + allow - deduct, 0);
    const pDate = payment_date ? payment_date.split('T')[0] : new Date().toISOString().split('T')[0];

    const insertSQL = `
      INSERT INTO payroll (
        school_id, staff_id, month, year, basic_salary, allowances,
        deductions, net_salary, payment_date, payment_method, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      staff_id,
      m,
      y,
      basic,
      allow,
      deduct,
      netSalary,
      pDate,
      payment_method,
      status
    ]);

    const selectSQL = `
      SELECT p.*, s.name, s.staff_id AS staff_code, s.designation, s.department
      FROM payroll p
      JOIN staff s ON s.id = p.staff_id AND s.school_id = p.school_id
      WHERE p.id = ? AND p.school_id = ?
    `;

    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Payroll record generated successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error generating payroll:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate payroll record',
      data: null
    });
  }
};

/**
 * Fetch payroll records filtered by month and year joined with staff details
 */
const getPayroll = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { month, year } = req.query;

    const currentMonth = month || new Date().getMonth() + 1;
    const currentYear = year || new Date().getFullYear();

    const selectSQL = `
      SELECT p.*, s.name, s.staff_id AS staff_code, s.designation, s.department, s.phone
      FROM payroll p
      JOIN staff s ON s.id = p.staff_id AND s.school_id = p.school_id
      WHERE p.school_id = ? AND p.month = ? AND p.year = ?
      ORDER BY p.id DESC
    `;

    const [rows] = await pool.query(selectSQL, [schoolId, currentMonth, currentYear]);

    return res.status(200).json({
      success: true,
      message: 'Payroll list retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching payroll list:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch payroll list',
      data: []
    });
  }
};

/**
 * Generate printable salary slip data for a staff member
 */
const generateSalarySlip = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { staffId } = req.params;
    const { month, year } = req.query;

    const m = month || new Date().getMonth() + 1;
    const y = year || new Date().getFullYear();

    // Fetch staff details
    const staffSQL = `SELECT s.* FROM staff s WHERE s.id = ? AND s.school_id = ?`;
    const [staffRows] = await pool.query(staffSQL, [staffId, schoolId]);

    if (!staffRows || staffRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member record not found',
        data: null
      });
    }
    const staff = staffRows[0];

    // Fetch payroll record
    const payrollSQL = `
      SELECT p.*
      FROM payroll p
      WHERE p.staff_id = ? AND p.month = ? AND p.year = ? AND p.school_id = ?
    `;
    const [payrollRows] = await pool.query(payrollSQL, [staffId, m, y, schoolId]);

    const payroll = payrollRows[0] || {
      month: m,
      year: y,
      basic_salary: staff.salary || 0,
      allowances: 0,
      deductions: 0,
      net_salary: staff.salary || 0,
      payment_date: new Date().toISOString().split('T')[0],
      payment_method: 'bank_transfer',
      status: 'pending'
    };

    return res.status(200).json({
      success: true,
      message: 'Salary slip generated successfully',
      data: {
        staff,
        payroll
      }
    });
  } catch (error) {
    console.error('Error generating salary slip:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate salary slip',
      data: null
    });
  }
};

module.exports = {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
  createLeave,
  getLeaves,
  updateLeaveStatus,
  generatePayroll,
  getPayroll,
  generateSalarySlip
};
