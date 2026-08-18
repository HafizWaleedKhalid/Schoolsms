// File: backend/controllers/settingsController.js

const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

/**
 * Fetch complete settings record for current school
 */
const getSchoolSettings = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    const selectSQL = `
      SELECT 
        s.id,
        s.name,
        s.logo,
        s.stamp,
        s.address,
        s.phone,
        s.email,
        s.primary_color,
        s.secondary_color,
        s.session_year,
        s.principal_name,
        s.principal_signature,
        s.favicon,
        s.receipt_header,
        s.result_footer,
        s.license_key,
        s.license_expiry,
        s.is_licensed,
        s.max_students,
        s.contact_phone,
        s.contact_email,
        s.website,
        s.plan_tier,
        s.feature_ai_insights,
        s.feature_ai_test_gen,
        s.feature_id_cards,
        s.feature_timetable
      FROM schools s
      WHERE s.id = ?
    `;

    const [rows] = await pool.query(selectSQL, [schoolId]);

    if (!rows || rows.length === 0) {
      // Fallback default school settings if no row exists yet
      return res.status(200).json({
        success: true,
        message: 'Default school settings loaded',
        data: {
          id: schoolId,
          name: 'Client School Portal',
          logo: null,
          stamp: null,
          address: 'Main Campus Address',
          phone: '',
          email: '',
          primary_color: '#2563eb',
          secondary_color: '#0f172a',
          session_year: '2026',
          principal_name: 'Principal',
          principal_signature: null,
          favicon: null,
          receipt_header: 'Official Fee Payment Receipt',
          result_footer: 'This report card is computer generated and officially valid.',
          license_key: 'SMS-2026-LIC-8894',
          license_expiry: '2027-12-31',
          is_licensed: 1,
          max_students: 2000,
          contact_phone: '',
          contact_email: '',
          website: ''
        }
      });
    }

    return res.status(200).json({
      success: true,
      message: 'School settings retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching school settings:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch school settings',
      data: null
    });
  }
};

/**
 * Update general school metadata, branding colors, and document footers
 */
const updateSchoolSettings = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      name,
      address,
      phone,
      email,
      website,
      session_year,
      principal_name,
      primary_color,
      secondary_color,
      receipt_header,
      result_footer,
      contact_phone,
      contact_email
    } = req.body;

    const updateSQL = `
      UPDATE schools s SET
        s.name = COALESCE(?, s.name),
        s.address = COALESCE(?, s.address),
        s.phone = COALESCE(?, s.phone),
        s.email = COALESCE(?, s.email),
        s.website = COALESCE(?, s.website),
        s.session_year = COALESCE(?, s.session_year),
        s.principal_name = COALESCE(?, s.principal_name),
        s.primary_color = COALESCE(?, s.primary_color),
        s.secondary_color = COALESCE(?, s.secondary_color),
        s.receipt_header = COALESCE(?, s.receipt_header),
        s.result_footer = COALESCE(?, s.result_footer),
        s.contact_phone = COALESCE(?, s.contact_phone),
        s.contact_email = COALESCE(?, s.contact_email)
      WHERE s.id = ?
    `;

    const values = [
      name ? name.trim() : null,
      address ? address.trim() : null,
      phone ? phone.trim() : null,
      email ? email.trim() : null,
      website ? website.trim() : null,
      session_year ? session_year.trim() : null,
      principal_name ? principal_name.trim() : null,
      primary_color ? primary_color.trim() : null,
      secondary_color ? secondary_color.trim() : null,
      receipt_header ? receipt_header.trim() : null,
      result_footer ? result_footer.trim() : null,
      contact_phone ? contact_phone.trim() : null,
      contact_email ? contact_email.trim() : null,
      schoolId
    ];

    await pool.query(updateSQL, values);

    const selectSQL = `SELECT s.* FROM schools s WHERE s.id = ?`;
    const [rows] = await pool.query(selectSQL, [schoolId]);

    return res.status(200).json({
      success: true,
      message: 'School settings updated successfully',
      data: rows[0] || req.body
    });
  } catch (error) {
    console.error('Error updating school settings:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update school settings',
      data: null
    });
  }
};

/**
 * Handle school logo file upload and update logo column
 */
const uploadLogo = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded',
        data: null
      });
    }

    // Ensure uploads/school directory exists
    const dir = 'uploads/school';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const relativePath = `/uploads/school/${req.file.filename}`;

    const updateSQL = `UPDATE schools s SET s.logo = ? WHERE s.id = ?`;
    await pool.query(updateSQL, [relativePath, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'School logo uploaded successfully',
      data: { logo: relativePath }
    });
  } catch (error) {
    console.error('Error uploading school logo:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload school logo',
      data: null
    });
  }
};

/**
 * Handle school official stamp file upload and update stamp column
 */
const uploadStamp = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded',
        data: null
      });
    }

    // Ensure uploads/school directory exists
    const dir = 'uploads/school';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const relativePath = `/uploads/school/${req.file.filename}`;

    const updateSQL = `UPDATE schools s SET s.stamp = ? WHERE s.id = ?`;
    await pool.query(updateSQL, [relativePath, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'School official stamp uploaded successfully',
      data: { stamp: relativePath }
    });
  } catch (error) {
    console.error('Error uploading school stamp:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload school stamp',
      data: null
    });
  }
};

/**
 * Handle principal signature file upload and update principal_signature column
 */
const uploadSignature = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file uploaded',
        data: null
      });
    }

    // Ensure uploads/school directory exists
    const dir = 'uploads/school';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const relativePath = `/uploads/school/${req.file.filename}`;

    const updateSQL = `UPDATE schools s SET s.principal_signature = ? WHERE s.id = ?`;
    await pool.query(updateSQL, [relativePath, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Principal signature uploaded successfully',
      data: { principal_signature: relativePath }
    });
  } catch (error) {
    console.error('Error uploading principal signature:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload principal signature',
      data: null
    });
  }
};

/**
 * Check license status and remaining days
 */
const checkLicense = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    const selectSQL = `
      SELECT s.license_key, s.license_expiry, s.is_licensed, s.max_students
      FROM schools s
      WHERE s.id = ?
    `;

    const [rows] = await pool.query(selectSQL, [schoolId]);
    const school = rows[0] || {
      license_key: 'SMS-2026-LIC-8894',
      license_expiry: '2027-12-31',
      is_licensed: 1,
      max_students: 2000
    };

    const expiryDate = new Date(school.license_expiry);
    const today = new Date();
    const timeDiff = expiryDate.getTime() - today.getTime();
    const daysRemaining = Math.ceil(timeDiff / (1000 * 3600 * 24));
    const isExpired = daysRemaining <= 0 || !school.is_licensed;

    return res.status(200).json({
      success: true,
      message: 'License details retrieved successfully',
      data: {
        license_key: school.license_key,
        license_expiry: school.license_expiry,
        is_licensed: Boolean(school.is_licensed),
        days_remaining: Math.max(daysRemaining, 0),
        is_expired: isExpired,
        status: isExpired ? 'Expired' : 'Active'
      }
    });
  } catch (error) {
    console.error('Error checking license:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to check license details',
      data: null
    });
  }
};

/**
 * Update school license key and expiry date (Super Admin only)
 */
const updateLicense = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { license_key, license_expiry, is_licensed = 1 } = req.body;

    if (!license_key || !license_expiry) {
      return res.status(400).json({
        success: false,
        message: 'license_key and license_expiry are required fields',
        data: null
      });
    }

    const updateSQL = `
      UPDATE schools s SET
        s.license_key = ?,
        s.license_expiry = ?,
        s.is_licensed = ?
      WHERE s.id = ?
    `;

    await pool.query(updateSQL, [license_key.trim(), license_expiry, is_licensed ? 1 : 0, schoolId]);

    return res.status(200).json({
      success: true,
      message: 'License updated successfully',
      data: {
        license_key,
        license_expiry,
        is_licensed: Boolean(is_licensed)
      }
    });
  } catch (error) {
    console.error('Error updating license:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update license',
      data: null
    });
  }
};

/**
 * GET /api/v1/settings/schools
 * Fetch list of all tenant schools & feature flags for Super Admin
 */
const getAllSchools = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        id, name, vendor_name, email, phone, is_active,
        plan_tier, license_key, license_expiry, is_licensed,
        feature_ai_insights, feature_ai_test_gen,
        feature_id_cards, feature_timetable, created_at
      FROM schools
      ORDER BY id ASC
    `);

    return res.status(200).json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Error fetching all schools:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch school list'
    });
  }
};

/**
 * PUT /api/v1/settings/schools/:id/features
 * Update feature flags & plan tier for a tenant school
 */
const updateSchoolFeatures = async (req, res) => {
  try {
    const { id } = req.params;
    const { plan_tier, feature_ai_insights, feature_ai_test_gen, feature_id_cards, feature_timetable } = req.body;

    const updates = [];
    const params = [];

    if (plan_tier !== undefined) {
      updates.push('plan_tier = ?');
      params.push(plan_tier);
    }
    if (feature_ai_insights !== undefined) {
      updates.push('feature_ai_insights = ?');
      params.push(feature_ai_insights ? 1 : 0);
    }
    if (feature_ai_test_gen !== undefined) {
      updates.push('feature_ai_test_gen = ?');
      params.push(feature_ai_test_gen ? 1 : 0);
    }
    if (feature_id_cards !== undefined) {
      updates.push('feature_id_cards = ?');
      params.push(feature_id_cards ? 1 : 0);
    }
    if (feature_timetable !== undefined) {
      updates.push('feature_timetable = ?');
      params.push(feature_timetable ? 1 : 0);
    }

    if (updates.length > 0) {
      params.push(id);
      await pool.query(`UPDATE schools SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return res.status(200).json({
      success: true,
      message: 'School feature licenses updated successfully'
    });
  } catch (error) {
    console.error('Error updating school features:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update school feature licenses'
    });
  }
};

/**
 * DELETE /api/v1/settings/schools/:id
 * Delete a tenant school (super_admin)
 */
const deleteSchool = async (req, res) => {
  try {
    const { id } = req.params;

    if (parseInt(id, 10) === 1) {
      return res.status(400).json({
        success: false,
        message: 'Master Tenant School #1 cannot be deleted.'
      });
    }

    // Temporarily disable foreign key checks to safely purge all tenant records and school entry
    await pool.query('SET FOREIGN_KEY_CHECKS = 0');
    await pool.query('DELETE FROM users WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM students WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM staff WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM timetable WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM admissions WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM fees WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM exams WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM attendance WHERE school_id = ?', [id]).catch(() => {});
    await pool.query('DELETE FROM id_cards WHERE school_id = ?', [id]).catch(() => {});

    await pool.query('DELETE FROM schools WHERE id = ?', [id]);
    await pool.query('SET FOREIGN_KEY_CHECKS = 1');

    return res.status(200).json({
      success: true,
      message: `School #${id} has been deleted successfully.`
    });
  } catch (error) {
    console.error('Error deleting school:', error);
    return res.status(500).json({
      success: false,
      message: error.sqlMessage || error.message || 'Failed to delete school.'
    });
  }
};

/**
 * POST /api/v1/settings/schools
 * Create/register a new client school (super_admin)
 */
const createSchool = async (req, res) => {
  try {
    const { name, email, phone, plan_tier } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'School Name is required.'
      });
    }

    const tier = plan_tier || 'pro';
    let feature_ai_insights = 0;
    let feature_ai_test_gen = 0;
    let feature_id_cards = 1;
    let feature_timetable = 1;

    if (tier === 'basic') {
      feature_id_cards = 0;
      feature_timetable = 0;
    } else if (tier === 'enterprise') {
      feature_ai_insights = 1;
      feature_ai_test_gen = 1;
    }

    const insertSQL = `
      INSERT INTO schools 
        (name, email, phone, vendor_name, plan_tier, feature_ai_insights, feature_ai_test_gen, feature_id_cards, feature_timetable)
      VALUES (?, ?, ?, 'Waleed Technologies', ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      name,
      email || null,
      phone || null,
      tier,
      feature_ai_insights,
      feature_ai_test_gen,
      feature_id_cards,
      feature_timetable
    ]);

    return res.status(201).json({
      success: true,
      message: `Client School "${name}" registered successfully with ID #${result.insertId}`,
      data: {
        id: result.insertId,
        name,
        email,
        phone,
        vendor_name: 'Waleed Technologies',
        plan_tier: tier,
        feature_ai_insights,
        feature_ai_test_gen,
        feature_id_cards,
        feature_timetable
      }
    });
  } catch (error) {
    console.error('Error creating school:', error);
    return res.status(500).json({
      success: false,
      message: error.sqlMessage || error.message || 'Failed to create client school.'
    });
  }
};

/**
 * Single-Step Atomic School + Principal Account Provisioning
 */
const provisionSchool = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const {
      name,
      phone,
      address,
      max_students = 500,
      plan_tier = 'pro',
      duration_months = 12,
      feature_ai_test_gen = 1,
      feature_id_cards = 1,
      feature_timetable = 1,
      principal_name,
      principal_email,
      principal_password
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'School Name is required.' });
    }
    if (!principal_name || !principal_name.trim()) {
      return res.status(400).json({ success: false, message: 'Principal Full Name is required.' });
    }
    if (!principal_email || !principal_email.trim() || !principal_email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid Principal Email address is required.' });
    }
    if (!principal_password || principal_password.length < 6) {
      return res.status(400).json({ success: false, message: 'Initial Temporary Password must be at least 6 characters long.' });
    }

    await connection.beginTransaction();

    const normalizedEmail = principal_email.trim().toLowerCase();

    // Check if principal email already exists
    const [existingUsers] = await connection.query(
      'SELECT id FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (existingUsers.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `An account with email "${normalizedEmail}" already exists in the system.`
      });
    }

    // Auto-generate License Key & Expiry Date
    const licenseKey = `MSPRO-${plan_tier.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-4)}`;
    const months = parseInt(duration_months, 10) || 12;
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + months);
    const expiryDateStr = expiryDate.toISOString().split('T')[0];

    // Enforce feature flag rules based on plan_tier
    const aiInsights = plan_tier === 'enterprise' ? 1 : (req.body.feature_ai_insights ? 1 : 0);
    const aiTestGen = plan_tier === 'basic' ? 0 : (feature_ai_test_gen ? 1 : 0);
    const idCards = plan_tier === 'basic' ? 0 : (feature_id_cards ? 1 : 0);
    const timetable = plan_tier === 'basic' ? 0 : (feature_timetable ? 1 : 0);

    // 1. Insert Tenant School
    const insertSchoolSQL = `
      INSERT INTO schools 
        (name, phone, contact_phone, address, max_students, plan_tier, license_key, license_expiry, is_licensed,
         feature_ai_insights, feature_ai_test_gen, feature_id_cards, feature_timetable, vendor_name, email, contact_email)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 'Waleed Technologies', ?, ?)
    `;

    const [schoolResult] = await connection.query(insertSchoolSQL, [
      name.trim(),
      phone ? phone.trim() : null,
      phone ? phone.trim() : null,
      address ? address.trim() : null,
      parseInt(max_students, 10) || 500,
      plan_tier,
      licenseKey,
      expiryDateStr,
      aiInsights,
      aiTestGen,
      idCards,
      timetable,
      normalizedEmail,
      normalizedEmail
    ]);

    const newSchoolId = schoolResult.insertId;

    // 2. Hash Principal Password & Insert User
    const hashedPassword = await bcrypt.hash(principal_password, 10);
    const insertUserSQL = `
      INSERT INTO users (name, email, password, role, school_id, is_active)
      VALUES (?, ?, ?, 'principal', ?, 1)
    `;

    const [userResult] = await connection.query(insertUserSQL, [
      principal_name.trim(),
      normalizedEmail,
      hashedPassword,
      newSchoolId
    ]);

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: `Tenant School "${name}" and Principal account created successfully!`,
      data: {
        school_id: newSchoolId,
        school_name: name.trim(),
        license_key: licenseKey,
        license_expiry: expiryDateStr,
        plan_tier,
        principal_id: userResult.insertId,
        principal_name: principal_name.trim(),
        principal_email: normalizedEmail,
        temporary_password: principal_password
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error provisioning school:', error);
    return res.status(400).json({
      success: false,
      message: error.sqlMessage || error.message || 'Failed to provision school & principal account.'
    });
  } finally {
    connection.release();
  }
};

/**
 * Fetch system audit logs for Super Admin
 */
const getAuditLogs = async (req, res) => {
  try {
    const query = `
      SELECT 
        al.id,
        al.action,
        al.module,
        al.ip,
        al.created_at,
        u.name as user_name,
        u.email as user_email,
        s.name as school_name
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN schools s ON al.school_id = s.id
      ORDER BY al.created_at DESC
      LIMIT 100
    `;
    const [rows] = await pool.query(query);
    return res.json({ success: true, data: rows || [] });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch audit logs.' });
  }
};

/**
 * Renew or Extend License for a Tenant School
 */
const renewSchoolLicense = async (req, res) => {
  try {
    const { id } = req.params;
    const { months, custom_expiry, plan_tier } = req.body;

    let newExpiryStr = custom_expiry;

    if (!newExpiryStr && months) {
      const [existing] = await pool.query('SELECT license_expiry FROM schools WHERE id = ?', [id]);
      let currentExpiry = existing[0]?.license_expiry ? new Date(existing[0].license_expiry) : new Date();
      if (isNaN(currentExpiry.getTime()) || currentExpiry < new Date()) {
        currentExpiry = new Date();
      }
      currentExpiry.setMonth(currentExpiry.getMonth() + (parseInt(months, 10) || 12));
      newExpiryStr = currentExpiry.toISOString().split('T')[0];
    }

    const updateSQL = `
      UPDATE schools 
      SET license_expiry = ?, is_licensed = 1 ${plan_tier ? ', plan_tier = ?' : ''}
      WHERE id = ?
    `;

    const params = plan_tier ? [newExpiryStr, plan_tier, id] : [newExpiryStr, id];
    await pool.query(updateSQL, params);

    return res.json({
      success: true,
      message: `License renewed successfully for School #${id} until ${newExpiryStr}!`,
      data: { id, license_expiry: newExpiryStr, is_licensed: 1, plan_tier }
    });
  } catch (error) {
    console.error('Error renewing school license:', error);
    return res.status(500).json({ success: false, message: 'Failed to renew license.' });
  }
};

/**
 * Toggle School License / Access Status (Active vs Suspended)
 */
const toggleSchoolStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_licensed } = req.body;
    const newStatus = is_licensed === 1 ? 1 : 0;

    await pool.query('UPDATE schools SET is_licensed = ? WHERE id = ?', [newStatus, id]);

    return res.json({
      success: true,
      message: `School #${id} access status updated to ${newStatus === 1 ? 'ACTIVE 🟢' : 'SUSPENDED 🔴'}`,
      data: { id, is_licensed: newStatus }
    });
  } catch (error) {
    console.error('Error toggling school status:', error);
    return res.status(500).json({ success: false, message: 'Failed to update school status.' });
  }
};

/**
 * Export JSON Backup Snapshot of Tenant School Data
 */
const exportSchoolBackup = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUser = req.user;

    // Security check: non-super_admin users can only backup their own school
    if (currentUser?.role !== 'super_admin' && parseInt(currentUser?.school_id, 10) !== parseInt(id, 10)) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: You can only export backup snapshots for your own tenant school.'
      });
    }

    const [[schoolRow]] = await pool.query('SELECT * FROM schools WHERE id = ?', [id]);
    if (!schoolRow) {
      return res.status(404).json({ success: false, message: 'Tenant school record not found.' });
    }

    // Fetch tenant-isolated record arrays
    const [usersRows] = await pool.query(
      'SELECT id, school_id, name, email, role, is_active, student_id, last_login, created_at FROM users WHERE school_id = ?',
      [id]
    ).catch(() => [[]]);

    const [studentRows] = await pool.query('SELECT * FROM students WHERE school_id = ?', [id]).catch(() => [[]]);
    const [staffRows] = await pool.query('SELECT * FROM staff WHERE school_id = ?', [id]).catch(() => [[]]);
    const [timetableRows] = await pool.query('SELECT * FROM timetable WHERE school_id = ?', [id]).catch(() => [[]]);
    const [feeRows] = await pool.query('SELECT * FROM fees WHERE school_id = ?', [id]).catch(() => [[]]);
    const [examRows] = await pool.query('SELECT * FROM exams WHERE school_id = ?', [id]).catch(() => [[]]);

    const backupSnapshot = {
      backup_timestamp: new Date().toISOString(),
      generator: 'MarkazSchool Pro SaaS Engine',
      school_id: parseInt(id, 10),
      tenant_school: schoolRow,
      statistics: {
        total_students: studentRows.length,
        total_staff: staffRows.length,
        total_users: usersRows.length,
        total_timetable_schedules: timetableRows.length,
        total_fee_records: feeRows.length,
        total_exam_records: examRows.length
      },
      tenant_data: {
        users: usersRows,
        students: studentRows,
        staff: staffRows,
        timetable: timetableRows,
        fees: feeRows,
        exams: examRows
      }
    };

    return res.json({ success: true, data: backupSnapshot });
  } catch (error) {
    console.error('Error exporting school backup:', error);
    return res.status(500).json({ success: false, message: 'Failed to export deep tenant backup.' });
  }
};

/**
 * POST /api/v1/settings/schools/:id/restore
 * Import/Restore JSON Backup Snapshot into a Tenant School
 */
const restoreSchoolBackup = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUser = req.user;
    const backupData = req.body;

    // Security check: non-super_admin users can only restore their own school
    if (currentUser?.role !== 'super_admin' && parseInt(currentUser?.school_id, 10) !== parseInt(id, 10)) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: You can only restore backup snapshots for your own tenant school.'
      });
    }

    if (!backupData || !backupData.tenant_school) {
      return res.status(400).json({
        success: false,
        message: 'Invalid backup file: Missing tenant_school configuration object.'
      });
    }

    const schoolId = parseInt(id, 10);
    const ts = backupData.tenant_school;
    const td = backupData.tenant_data || {};

    // 1. Update school configuration in `schools` table
    const updateSchoolSQL = `
      UPDATE schools SET
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        address = COALESCE(?, address),
        primary_color = COALESCE(?, primary_color),
        secondary_color = COALESCE(?, secondary_color),
        principal_name = COALESCE(?, principal_name),
        website = COALESCE(?, website)
      WHERE id = ?
    `;
    await pool.query(updateSchoolSQL, [
      ts.name || null,
      ts.phone || null,
      ts.email || null,
      ts.address || null,
      ts.primary_color || null,
      ts.secondary_color || null,
      ts.principal_name || null,
      ts.website || null,
      schoolId
    ]);

    // 2. Restore Students array if provided
    let restoredStudentsCount = 0;
    if (Array.isArray(td.students) && td.students.length > 0) {
      for (const st of td.students) {
        if (!st.student_name && !st.name) continue;
        const studentName = st.student_name || st.name;
        const [existing] = await pool.query(
          'SELECT id FROM students WHERE school_id = ? AND (roll_no = ? OR student_name = ?)',
          [schoolId, st.roll_no || '', studentName]
        );
        if (existing.length === 0) {
          await pool.query(
            `INSERT INTO students (school_id, student_name, roll_no, class, father_name, phone, address)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [schoolId, studentName, st.roll_no || null, st.class || '10th', st.father_name || null, st.phone || null, st.address || null]
          ).catch(() => {});
          restoredStudentsCount++;
        }
      }
    }

    // 3. Restore Staff array if provided
    let restoredStaffCount = 0;
    if (Array.isArray(td.staff) && td.staff.length > 0) {
      for (const stf of td.staff) {
        if (!stf.name) continue;
        const [existing] = await pool.query(
          'SELECT id FROM staff WHERE school_id = ? AND name = ?',
          [schoolId, stf.name]
        );
        if (existing.length === 0) {
          await pool.query(
            `INSERT INTO staff (school_id, name, designation, phone, email)
             VALUES (?, ?, ?, ?, ?)`,
            [schoolId, stf.name, stf.designation || 'Teacher', stf.phone || null, stf.email || null]
          ).catch(() => {});
          restoredStaffCount++;
        }
      }
    }

    // 4. Restore Timetable array if provided
    let restoredTimetableCount = 0;
    if (Array.isArray(td.timetable) && td.timetable.length > 0) {
      for (const tt of td.timetable) {
        if (!tt.class_name || !tt.subject) continue;
        const [existing] = await pool.query(
          'SELECT id FROM timetable WHERE school_id = ? AND class_name = ? AND day = ? AND time_slot = ?',
          [schoolId, tt.class_name, tt.day || '', tt.time_slot || '']
        );
        if (existing.length === 0) {
          await pool.query(
            `INSERT INTO timetable (school_id, class_name, subject, teacher_name, day, time_slot, room_no)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [schoolId, tt.class_name, tt.subject, tt.teacher_name || null, tt.day || 'Monday', tt.time_slot || '09:00 AM', tt.room_no || '101']
          ).catch(() => {});
          restoredTimetableCount++;
        }
      }
    }

    return res.json({
      success: true,
      message: `Tenant school #${schoolId} data restored successfully! (${restoredStudentsCount} students, ${restoredStaffCount} staff, ${restoredTimetableCount} timetable entries processed)`,
      data: {
        school_id: schoolId,
        restored_students: restoredStudentsCount,
        restored_staff: restoredStaffCount,
        restored_timetable: restoredTimetableCount
      }
    });
  } catch (error) {
    console.error('Error restoring school backup:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to restore backup snapshot.' });
  }
};

/**
 * Get / Update System Integration Configuration
 */
const CONFIG_FILE = path.join(__dirname, '../config/system_config.json');

const getSystemConfig = async (req, res) => {
  try {
    let configData = {
      smsGatewayKey: 'TWILIO_SECRET_LAN_88921',
      paymentKey: 'STRIPE_LIVE_KEY_PK_99182',
      uploadStoragePath: 'c:\\Projects\\school-ms\\backend\\uploads\\',
      localIp: '192.168.1.100:5000'
    };
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
      configData = JSON.parse(raw);
    }
    return res.json({ success: true, data: configData });
  } catch (error) {
    console.error('Error reading system config:', error);
    return res.status(500).json({ success: false, message: 'Failed to read system config.' });
  }
};

const updateSystemConfig = async (req, res) => {
  try {
    const configData = req.body;
    fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(configData, null, 2), 'utf-8');
    return res.json({ success: true, message: 'System integration keys and storage configuration saved successfully!', data: configData });
  } catch (error) {
    console.error('Error saving system config:', error);
    return res.status(500).json({ success: false, message: 'Failed to save system config.' });
  }
};

module.exports = {
  getSchoolSettings,
  updateSchoolSettings,
  uploadLogo,
  uploadStamp,
  uploadSignature,
  checkLicense,
  updateLicense,
  getAllSchools,
  updateSchoolFeatures,
  deleteSchool,
  createSchool,
  provisionSchool,
  getAuditLogs,
  renewSchoolLicense,
  toggleSchoolStatus,
  exportSchoolBackup,
  restoreSchoolBackup,
  getSystemConfig,
  updateSystemConfig
};
