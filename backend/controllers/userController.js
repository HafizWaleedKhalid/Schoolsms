// backend/controllers/userController.js

const bcrypt = require('bcryptjs');
const pool = require('../config/db');

/**
 * Helper to check if current user is authorized to manage target user based on role hierarchy
 */
const canManageUserRole = (currentUserRole, targetUserRole) => {
  if (currentUserRole === 'super_admin') return true;
  if (currentUserRole === 'principal') {
    return targetUserRole !== 'super_admin' && targetUserRole !== 'principal';
  }
  if (currentUserRole === 'admin') {
    return targetUserRole !== 'super_admin' && targetUserRole !== 'principal' && targetUserRole !== 'admin';
  }
  return false;
};

/**
 * Create a new user account
 */
const createUser = async (req, res) => {
  try {
    const currentUserRole = req.user?.role;
    const schoolId = (currentUserRole === 'super_admin' && req.body.school_id)
      ? parseInt(req.body.school_id, 10)
      : (req.user?.school_id || 1);

    const { name, email, password, role, is_active = 1, student_id = null } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and role are required fields',
        data: null
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long',
        data: null
      });
    }

    // Role hierarchy restriction: Non-super_admins cannot create super_admin or principal
    if (!canManageUserRole(currentUserRole, role)) {
      return res.status(403).json({
        success: false,
        message: `You are not authorized to create accounts with the '${role}' role`,
        data: null
      });
    }

    // Check if email already exists in target school
    const [existing] = await pool.query(
      `SELECT id FROM users WHERE email = ? AND school_id = ?`,
      [email.trim().toLowerCase(), schoolId]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email address already exists in your school',
        data: null
      });
    }

    // Hash password with bcryptjs saltRounds=10 for instant response
    const hashedPassword = await bcrypt.hash(password, 10);

    const insertSQL = `
      INSERT INTO users (school_id, name, email, password, role, is_active, student_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      name.trim(),
      email.trim().toLowerCase(),
      hashedPassword,
      role,
      is_active ? 1 : 0,
      student_id || null
    ]);

    const selectSQL = `
      SELECT id, school_id, name, email, role, is_active, student_id, last_login, created_at
      FROM users
      WHERE id = ? AND school_id = ?
    `;
    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating user:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create user',
      data: null
    });
  }
};

/**
 * Get all users for school with search, filters & pagination
 */
const getAllUsers = async (req, res) => {
  try {
    const currentUserRole = req.user?.role;
    const { search = '', role = 'all', is_active = 'all', school_id, page = 1, limit = 10 } = req.query;

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const offset = (pageNum - 1) * limitNum;

    let baseSQL = '';
    const params = [];

    if (currentUserRole === 'super_admin') {
      if (school_id && school_id !== 'all') {
        baseSQL = `FROM users WHERE school_id = ?`;
        params.push(parseInt(school_id, 10));
      } else {
        baseSQL = `FROM users WHERE 1=1`;
      }
    } else {
      const schoolId = req.user?.school_id || 1;
      baseSQL = `FROM users WHERE school_id = ? AND role != 'super_admin'`;
      params.push(schoolId);
    }

    if (search.trim()) {
      baseSQL += ` AND (name LIKE ? OR email LIKE ?)`;
      const searchPattern = `%${search.trim()}%`;
      params.push(searchPattern, searchPattern);
    }

    if (role && role !== 'all') {
      baseSQL += ` AND role = ?`;
      params.push(role);
    }

    if (is_active !== undefined && is_active !== 'all') {
      baseSQL += ` AND is_active = ?`;
      params.push(is_active === 'true' || is_active === '1' ? 1 : 0);
    }

    // Get total count
    const [countRows] = await pool.query(`SELECT COUNT(*) AS total ${baseSQL}`, params);
    const total = countRows[0]?.total || 0;
    const totalPages = Math.ceil(total / limitNum) || 1;

    // Get paginated users excluding password
    const selectSQL = `
      SELECT id, school_id, name, email, role, is_active, student_id, last_login, created_at
      ${baseSQL}
      ORDER BY id DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(selectSQL, [...params, limitNum, offset]);

    return res.status(200).json({
      success: true,
      message: 'Users retrieved successfully',
      data: rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch users',
      data: []
    });
  }
};

/**
 * Get single user by ID
 */
const getUserById = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const [rows] = await pool.query(
      `SELECT id, school_id, name, email, role, is_active, student_id, last_login, created_at
       FROM users
       WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User record not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch user',
      data: null
    });
  }
};

/**
 * Update user details (name, role, is_active, student_id)
 */
const updateUser = async (req, res) => {
  try {
    const currentSchoolId = req.user?.school_id || 1;
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role;
    const { id } = req.params;
    const { name, email, role, is_active, student_id, school_id } = req.body;

    let existing;
    if (currentUserRole === 'super_admin') {
      [existing] = await pool.query(`SELECT id, role, email, school_id FROM users WHERE id = ?`, [id]);
    } else {
      [existing] = await pool.query(`SELECT id, role, email, school_id FROM users WHERE id = ? AND school_id = ?`, [id, currentSchoolId]);
    }

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User record not found',
        data: null
      });
    }

    const targetUserRole = existing[0].role;

    // Hierarchy check: verify current user can manage target user
    if (!canManageUserRole(currentUserRole, targetUserRole)) {
      return res.status(403).json({
        success: false,
        message: `You are not authorized to edit accounts with role '${targetUserRole}'`,
        data: null
      });
    }

    // User cannot change their own role
    if (parseInt(id) === parseInt(currentUserId) && role && role !== targetUserRole) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own user role',
        data: null
      });
    }

    // Role assignment hierarchy check
    if (role && role !== targetUserRole && !canManageUserRole(currentUserRole, role)) {
      return res.status(403).json({
        success: false,
        message: `You are not authorized to assign the '${role}' role`,
        data: null
      });
    }

    // Check duplicate email if changed
    if (email && email.trim().toLowerCase() !== existing[0].email.toLowerCase()) {
      const [dup] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ?', [email.trim().toLowerCase(), id]);
      if (dup.length > 0) {
        return res.status(400).json({
          success: false,
          message: `An account with email "${email.trim()}" already exists.`,
          data: null
        });
      }
    }

    const updates = [];
    const params = [];

    if (name && name.trim()) {
      updates.push('name = ?');
      params.push(name.trim());
    }

    if (email && email.trim()) {
      updates.push('email = ?');
      params.push(email.trim().toLowerCase());
    }

    if (role) {
      updates.push('role = ?');
      params.push(role);
    }

    if (school_id && currentUserRole === 'super_admin') {
      updates.push('school_id = ?');
      params.push(parseInt(school_id, 10));
    }

    if (is_active !== undefined) {
      updates.push('is_active = ?');
      params.push(is_active ? 1 : 0);
    }

    if (student_id !== undefined) {
      updates.push('student_id = ?');
      params.push(student_id || null);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No update fields provided',
        data: null
      });
    }

    params.push(id);

    const updateSQL = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
    await pool.query(updateSQL, params);

    const [rows] = await pool.query(
      `SELECT id, school_id, name, email, role, is_active, student_id, last_login, created_at
       FROM users WHERE id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'User account updated successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update user',
      data: null
    });
  }
};

/**
 * Reset user password (authorized roles with role hierarchy check)
 */
const resetPassword = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const currentUserRole = req.user?.role;
    const { id } = req.params;
    const { password } = req.body;

    if (!password || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long',
        data: null
      });
    }

    const [existing] = await pool.query(
      `SELECT id, role FROM users WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User record not found',
        data: null
      });
    }

    const targetUserRole = existing[0].role;

    // Hierarchy check: verify current user can reset password for target user
    if (!canManageUserRole(currentUserRole, targetUserRole)) {
      return res.status(403).json({
        success: false,
        message: `You are not authorized to reset passwords for accounts with role '${targetUserRole}'`,
        data: null
      });
    }

    // Hash new password with saltRounds=12
    const hashedPassword = await bcrypt.hash(password, 12);

    await pool.query(
      `UPDATE users SET password = ? WHERE id = ? AND school_id = ?`,
      [hashedPassword, id, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully',
      data: null
    });
  } catch (error) {
    console.error('Error resetting password:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to reset password',
      data: null
    });
  }
};

/**
 * Toggle user active/inactive status (with role hierarchy check)
 */
const toggleUserStatus = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role;
    const { id } = req.params;

    if (parseInt(id) === parseInt(currentUserId)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account',
        data: null
      });
    }

    const [existing] = await pool.query(
      `SELECT id, role, is_active FROM users WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User record not found',
        data: null
      });
    }

    const targetUserRole = existing[0].role;

    // Hierarchy check: verify current user can change status of target user
    if (!canManageUserRole(currentUserRole, targetUserRole)) {
      return res.status(403).json({
        success: false,
        message: `You are not authorized to change status for accounts with role '${targetUserRole}'`,
        data: null
      });
    }

    const newStatus = existing[0].is_active ? 0 : 1;

    await pool.query(
      `UPDATE users SET is_active = ? WHERE id = ? AND school_id = ?`,
      [newStatus, id, schoolId]
    );

    const [rows] = await pool.query(
      `SELECT id, school_id, name, email, role, is_active, student_id, last_login, created_at
       FROM users WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: `User status changed to ${newStatus ? 'active' : 'inactive'}`,
      data: rows[0]
    });
  } catch (error) {
    console.error('Error toggling user status:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to toggle user status',
      data: null
    });
  }
};

/**
 * Delete user account (super_admin only)
 */
const deleteUser = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role;
    const { id } = req.params;

    if (currentUserRole !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admin is authorized to delete user accounts',
        data: null
      });
    }

    if (parseInt(id) === parseInt(currentUserId)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account',
        data: null
      });
    }

    const [existing] = await pool.query(
      `SELECT id FROM users WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    if (!existing || existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User record not found',
        data: null
      });
    }

    await pool.query(`DELETE FROM users WHERE id = ? AND school_id = ?`, [id, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully',
      data: null
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete user',
      data: null
    });
  }
};

/**
 * Get profile info for logged-in user
 */
const getProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    const schoolId = req.user?.school_id || 1;

    const [rows] = await pool.query(
      `SELECT u.id, u.school_id, u.name, u.email, u.role, u.is_active, u.student_id, u.last_login, u.created_at, s.name AS school_name
       FROM users u
       LEFT JOIN schools s ON u.school_id = s.id
       WHERE u.id = ? AND u.school_id = ?`,
      [userId, schoolId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile fetched successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch profile',
      data: null
    });
  }
};

/**
 * Update password for logged-in user (self-service)
 */
const updateOwnPassword = async (req, res) => {
  try {
    const userId = req.user?.id;
    const schoolId = req.user?.school_id || 1;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
        data: null
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long',
        data: null
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match',
        data: null
      });
    }

    // Fetch user current password hash
    const [rows] = await pool.query(
      `SELECT id, password FROM users WHERE id = ? AND school_id = ?`,
      [userId, schoolId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User account not found',
        data: null
      });
    }

    const user = rows[0];

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
        data: null
      });
    }

    // Hash new password with saltRounds=10
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password in DB
    await pool.query(
      `UPDATE users SET password = ? WHERE id = ? AND school_id = ?`,
      [hashedPassword, userId, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
      data: null
    });
  } catch (error) {
    console.error('Error updating own password:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update password',
      data: null
    });
  }
};

module.exports = {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  resetPassword,
  toggleUserStatus,
  deleteUser,
  getProfile,
  updateOwnPassword
};
