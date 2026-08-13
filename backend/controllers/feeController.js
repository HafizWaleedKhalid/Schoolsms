const pool = require('../config/db');
const { getDailyFeeSummary } = require('../tools/agentTools');

/**
 * Generate auto-increment receipt number formatted as RCP-2026-001
 * @param {number} schoolId - Current school ID
 * @returns {Promise<string>} Generated receipt number
 */
const generateReceiptNo = async (schoolId) => {
  try {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const targetSchoolId = schoolId || 1;
    const prefix = `RCP-S${targetSchoolId}-${currentYear}-${currentMonth}-`;

    const countQuery = `
      SELECT COUNT(*) as total 
      FROM fee_collections 
      WHERE school_id = ? AND (receipt_no LIKE ? OR receipt_no LIKE ?)
    `;
    const [rows] = await pool.query(countQuery, [targetSchoolId, `${prefix}%`, `RCP-${currentYear}-${currentMonth}-%`]);
    const nextNum = (rows[0]?.total || 0) + 1;
    const paddedIndex = String(nextNum).padStart(3, '0');

    return `${prefix}${paddedIndex}`;
  } catch (error) {
    console.error('Error generating receipt number:', error.message);
    const fallbackRandom = Math.floor(100 + Math.random() * 900);
    return `RCP-S${schoolId || 1}-${new Date().getFullYear()}-${fallbackRandom}`;
  }
};

const MONTH_NAMES = [
  "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/**
 * Fetch 4-Month Fee History for a Student
 */
const getStudentFeeHistory = async (studentId, schoolId, limit = 4) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, month, year, total_amount, paid_amount, balance, discount, fine, status, payment_date, receipt_no
       FROM fee_collections
       WHERE student_id = ? AND school_id = ?
       ORDER BY year DESC, month DESC, id DESC
       LIMIT ?`,
      [studentId, schoolId, Number(limit) || 4]
    );

    return rows.map(r => ({
      ...r,
      month_name: `${MONTH_NAMES[r.month] || ('Month ' + r.month)} ${r.year}`,
      total_amount: parseFloat(r.total_amount || 0),
      paid_amount: parseFloat(r.paid_amount || 0),
      balance: parseFloat(r.balance || 0)
    }));
  } catch (err) {
    console.error('Error fetching student fee history:', err);
    return [];
  }
};

/**
 * Enriches receipt data payload with 4-Month Payment History, Past Arrears & Total Dues calculation
 */
const enrichReceiptPayload = async (receiptData, schoolId) => {
  if (!receiptData) return receiptData;

  const studentId = receiptData.student_id;
  
  // 1. Fetch 4-month history
  const history = await getStudentFeeHistory(studentId, schoolId, 4);
  
  // 2. Calculate past arrears (sum of balances of all OTHER unpaid/partial months except this current receipt)
  const [arrearsRows] = await pool.query(
    `SELECT COALESCE(SUM(balance), 0) AS total_arrears
     FROM fee_collections
     WHERE student_id = ? AND school_id = ? AND id != ?
       AND (status = 'partial' OR status = 'unpaid' OR balance > 0)`,
    [studentId, schoolId, receiptData.id || 0]
  );
  
  const pastArrears = parseFloat(arrearsRows[0]?.total_arrears || 0);

  // 3. Overpayment guard: calculate change_due / advance_credit if paid_amount > net_amount
  const totalAmt = parseFloat(receiptData.total_amount || 0);
  const discountVal = parseFloat(receiptData.discount || receiptData.discount_amount || 0);
  const fineVal = parseFloat(receiptData.fine || receiptData.fine_amount || 0);
  const paidVal = parseFloat(receiptData.paid_amount || 0);

  const netAmount = totalAmt - discountVal + fineVal;
  const currentBalance = Math.max(0, netAmount - paidVal);
  const overpaidAmount = paidVal > netAmount ? (paidVal - netAmount) : 0;
  
  const totalOutstandingDues = currentBalance + pastArrears;

  return {
    ...receiptData,
    discount_amount: discountVal,
    fine_amount: fineVal,
    paid_amount: paidVal,
    balance_amount: currentBalance,
    change_due: overpaidAmount,
    advance_credit: overpaidAmount,
    past_arrears: pastArrears,
    total_outstanding_dues: totalOutstandingDues,
    payment_history: history
  };
};

/**
 * Create a new fee category for current school
 */
const createFeeCategory = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO fee_categories (school_id, name, description, is_active)
      VALUES (?, ?, ?, 1)
    `;
    const [result] = await pool.query(insertSQL, [schoolId, name.trim(), description || '']);

    const selectSQL = `SELECT * FROM fee_categories WHERE id = ? AND school_id = ?`;
    const [newCategory] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Fee category created successfully',
      data: newCategory[0]
    });
  } catch (error) {
    console.error('Error creating fee category:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create fee category',
      data: null
    });
  }
};

/**
 * Fetch all active fee categories for school
 */
const getFeeCategories = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;

    const selectSQL = `
      SELECT * FROM fee_categories 
      WHERE school_id = ? AND is_active = 1
      ORDER BY name ASC
    `;
    const [rows] = await pool.query(selectSQL, [schoolId]);

    return res.status(200).json({
      success: true,
      message: 'Fee categories retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching fee categories:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch fee categories',
      data: []
    });
  }
};

/**
 * Create a new class fee structure entry
 */
const createFeeStructure = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { class_id, category_id, amount, frequency = 'monthly' } = req.body;

    if (!class_id || !category_id || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: 'class_id, category_id, and amount are required',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO fee_structures (school_id, class_id, category_id, amount, frequency, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `;
    const [result] = await pool.query(insertSQL, [
      schoolId,
      class_id,
      category_id,
      parseFloat(amount),
      frequency
    ]);

    const selectSQL = `
      SELECT 
        fs.id,
        fs.school_id,
        fs.class_id,
        fs.category_id,
        fs.amount,
        fs.frequency,
        fs.created_at,
        c.name AS class_name,
        fc.name AS category_name
      FROM fee_structures fs
      LEFT JOIN classes c ON c.id = fs.class_id AND c.school_id = fs.school_id
      LEFT JOIN fee_categories fc ON fs.category_id = fc.id
      WHERE fs.id = ? AND fs.school_id = ?
    `;
    const [rows] = await pool.query(selectSQL, [result.insertId, schoolId]);

    return res.status(201).json({
      success: true,
      message: 'Fee structure created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating fee structure:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create fee structure',
      data: null
    });
  }
};

/**
 * Fetch all fee structures for school joined with classes and categories
 */
const getFeeStructures = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { class_id } = req.query;

    let selectSQL = `
      SELECT 
        fs.id,
        fs.school_id,
        fs.class_id,
        fs.category_id,
        fs.amount,
        fs.frequency,
        fs.created_at,
        c.name AS class_name,
        fc.name AS category_name,
        fc.description AS category_description
      FROM fee_structures fs
      LEFT JOIN classes c ON c.id = fs.class_id AND c.school_id = fs.school_id
      LEFT JOIN fee_categories fc ON fs.category_id = fc.id
      WHERE fs.school_id = ? AND fs.is_active = 1
    `;
    const queryParams = [schoolId];

    if (class_id && class_id !== 'all') {
      selectSQL += ` AND fs.class_id = ?`;
      queryParams.push(class_id);
    }

    selectSQL += ` ORDER BY CAST(fs.class_id AS UNSIGNED) ASC, fc.name ASC`;

    const [rows] = await pool.query(selectSQL, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Fee structures retrieved successfully',
      data: rows
    });
  } catch (error) {
    console.error('Error fetching fee structures:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch fee structures',
      data: []
    });
  }
};

/**
 * Update an existing fee structure entry
 */
const updateFeeStructure = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;
    const { class_id, category_id, amount, frequency } = req.body;

    const [existing] = await pool.query(
      `SELECT id FROM fee_structures WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Fee structure entry not found',
        data: null
      });
    }

    await pool.query(
      `UPDATE fee_structures 
       SET class_id = ?, category_id = ?, amount = ?, frequency = ? 
       WHERE id = ? AND school_id = ?`,
      [class_id, category_id, parseFloat(amount), frequency, id, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: 'Fee structure updated successfully',
      data: null
    });
  } catch (error) {
    console.error('Error updating fee structure:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update fee structure',
      data: null
    });
  }
};

/**
 * Delete a fee structure entry (soft delete by setting is_active = 0)
 */
const deleteFeeStructure = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    await pool.query(
      `UPDATE fee_structures SET is_active = 0 WHERE id = ? AND school_id = ?`,
      [id, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: 'Fee structure deleted successfully',
      data: null
    });
  } catch (error) {
    console.error('Error deleting fee structure:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete fee structure',
      data: null
    });
  }
};

/**
 * Collect student fee payment and generate receipt
 */
const collectFee = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;

    const {
      student_id,
      class_id,
      month,
      year,
      total_amount = 0,
      discount = 0,
      discount_amount = 0,
      fine = 0,
      fine_amount = 0,
      paid_amount,
      payment_method = 'cash',
      payment_date,
      remarks
    } = req.body;

    if (!student_id || paid_amount === undefined || paid_amount === null || paid_amount === '') {
      return res.status(400).json({
        success: false,
        message: 'Valid student_id and paid_amount are required',
        data: null
      });
    }

    const paidVal = parseFloat(paid_amount);
    const totalVal = parseFloat(total_amount || 0);
    const discountVal = parseFloat(discount || discount_amount || 0);
    const fineVal = parseFloat(fine || fine_amount || 0);

    if (isNaN(paidVal)) {
      return res.status(400).json({
        success: false,
        message: 'paid_amount must be a valid number',
        data: null
      });
    }

    if (paidVal < 0 || totalVal < 0 || discountVal < 0 || fineVal < 0) {
      return res.status(400).json({
        success: false,
        message: 'Fee amounts (paid_amount, total_amount, discount, fine) cannot be negative numbers',
        data: null
      });
    }

    const currentYear = year || new Date().getFullYear();
    const currentMonth = month || new Date().getMonth() + 1;
    const pDate = payment_date ? payment_date.split('T')[0] : new Date().toISOString().split('T')[0];

    const detailSQL = `
      SELECT 
        fc.*,
        s.student_id AS student_code,
        s.student_name,
        s.father_name,
        s.phone,
        s.class_id
      FROM fee_collections fc
      JOIN students s ON fc.student_id = s.id AND fc.class_id = s.class_id
      WHERE fc.id = ? AND fc.school_id = ?
    `;

    // Check existing payment for this student, month, and year
    const [existing] = await pool.query(
      `SELECT id, receipt_no, status, paid_amount, total_amount, discount, fine, balance 
       FROM fee_collections 
       WHERE student_id = ? 
       AND month = ? 
       AND year = ? 
       AND school_id = ?`,
      [student_id, currentMonth, currentYear, schoolId]
    );

    if (existing.length > 0) {
      const existingRec = existing[0];
      if (existingRec.status === 'paid' && parseFloat(existingRec.balance || 0) <= 0) {
        return res.status(400).json({
          success: false,
          message: `Fee for this month is already fully paid. (Receipt: ${existingRec.receipt_no})`,
          data: null
        });
      }

      // If existing payment was partial or has a remaining balance, update it!
      const additionalPaid = parseFloat(paid_amount) || 0;
      const newPaidAmount = parseFloat(existingRec.paid_amount || 0) + additionalPaid;
      const total = parseFloat(total_amount) || parseFloat(existingRec.total_amount || 0);
      const discountVal = parseFloat(discount || discount_amount) || parseFloat(existingRec.discount || 0);
      const fineVal = parseFloat(fine || fine_amount) || parseFloat(existingRec.fine || 0);

      const netAmount = total - discountVal + fineVal;
      const newBalance = netAmount - newPaidAmount;
      const newStatus = newBalance <= 0 ? 'paid' : 'partial';

      const updateSQL = `
        UPDATE fee_collections SET
          paid_amount = ?,
          balance = ?,
          status = ?,
          payment_method = ?,
          payment_date = ?,
          remarks = CONCAT(COALESCE(remarks, ''), ' | Top-up payment: PKR ', ?, ' on ', ?)
        WHERE id = ? AND school_id = ?
      `;

      await pool.query(updateSQL, [
        newPaidAmount,
        newBalance < 0 ? 0 : newBalance,
        newStatus,
        payment_method,
        pDate,
        additionalPaid,
        pDate,
        existingRec.id,
        schoolId
      ]);

      const [updatedRows] = await pool.query(detailSQL, [existingRec.id, schoolId]);
      const enrichedPayload = await enrichReceiptPayload(updatedRows[0], schoolId);

      return res.status(200).json({
        success: true,
        message: `Partial fee balance payment updated successfully. (Receipt: ${existingRec.receipt_no})`,
        data: enrichedPayload
      });
    }

    const total = parseFloat(total_amount) || 0;
    const paid = parseFloat(paid_amount) || 0;

    const netAmount = total - discountVal + fineVal;
    const balance = netAmount - paid;
    const paymentStatus = balance <= 0 ? 'paid' : 'partial';

    const receiptNo = await generateReceiptNo(schoolId);

    const insertSQL = `
      INSERT INTO fee_collections (
        school_id, receipt_no, student_id, class_id, month, year,
        total_amount, discount, fine, paid_amount, balance,
        payment_method, payment_date, status, remarks, collected_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      schoolId,
      receiptNo,
      student_id,
      class_id || '1',
      currentMonth,
      currentYear,
      total,
      discountVal,
      fineVal,
      paid,
      balance < 0 ? 0 : balance,
      payment_method,
      pDate,
      paymentStatus,
      remarks || '',
      userId
    ];

    const [result] = await pool.query(insertSQL, values);

    const [rows] = await pool.query(detailSQL, [result.insertId, schoolId]);
    const enrichedPayload = await enrichReceiptPayload(rows[0], schoolId);

    return res.status(201).json({
      success: true,
      message: 'Fee payment collected successfully',
      data: enrichedPayload
    });
  } catch (error) {
    console.error('Error collecting fee:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to collect fee payment',
      data: null
    });
  }
};

/**
 * Fetch paginated list of fee collections with filters
 */
const getFeeCollection = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      month,
      year,
      class_id,
      status,
      search,
      page = 1,
      limit = 10
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const offset = (pageNum - 1) * limitNum;

    let querySQL = `
      SELECT 
        fc.*,
        s.student_id AS student_code,
        s.student_name,
        s.father_name,
        s.phone,
        s.class_id
      FROM fee_collections fc
      JOIN students s ON fc.student_id = s.id
      WHERE fc.school_id = ?
    `;

    let countSQL = `
      SELECT COUNT(*) AS total
      FROM fee_collections fc
      JOIN students s ON fc.student_id = s.id
      WHERE fc.school_id = ?
    `;

    const queryParams = [schoolId];
    const countParams = [schoolId];

    if (month && month !== 'all') {
      querySQL += ` AND fc.month = ?`;
      countSQL += ` AND fc.month = ?`;
      queryParams.push(month);
      countParams.push(month);
    }

    if (year && year !== 'all') {
      querySQL += ` AND fc.year = ?`;
      countSQL += ` AND fc.year = ?`;
      queryParams.push(year);
      countParams.push(year);
    }

    if (class_id && class_id !== 'all') {
      querySQL += ` AND fc.class_id = ?`;
      countSQL += ` AND fc.class_id = ?`;
      queryParams.push(class_id);
      countParams.push(class_id);
    }

    if (status && status !== 'all') {
      querySQL += ` AND fc.status = ?`;
      countSQL += ` AND fc.status = ?`;
      queryParams.push(status);
      countParams.push(status);
    }

    if (search && search.trim() !== '') {
      const searchPattern = `%${search.trim()}%`;
      querySQL += ` AND (s.student_name LIKE ? OR s.student_id LIKE ? OR fc.receipt_no LIKE ?)`;
      countSQL += ` AND (s.student_name LIKE ? OR s.student_id LIKE ? OR fc.receipt_no LIKE ?)`;
      queryParams.push(searchPattern, searchPattern, searchPattern);
      countParams.push(searchPattern, searchPattern, searchPattern);
    }

    querySQL += ` ORDER BY fc.id DESC LIMIT ? OFFSET ?`;
    queryParams.push(limitNum, offset);

    const [rows] = await pool.query(querySQL, queryParams);
    const [countRows] = await pool.query(countSQL, countParams);

    const total = countRows[0]?.total || 0;
    const totalPages = Math.ceil(total / limitNum) || 1;

    return res.status(200).json({
      success: true,
      message: 'Fee collections retrieved successfully',
      data: rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching fee collections:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch fee collections',
      data: []
    });
  }
};

/**
 * Get fee payment history for a single student
 */
const getStudentFee = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { studentId } = req.params;

    // Fetch student info
    const studentSQL = `SELECT * FROM students WHERE id = ? AND school_id = ?`;
    const [studentRows] = await pool.query(studentSQL, [studentId, schoolId]);

    if (!studentRows || studentRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found',
        data: null
      });
    }

    const student = studentRows[0];

    // Fetch fee structure for student's class
    const structureSQL = `
      SELECT 
        fs.id,
        fs.amount,
        fs.frequency,
        fc.name AS category_name,
        c.name AS class_name
      FROM fee_structures fs
      LEFT JOIN classes c ON c.id = CAST(fs.class_id AS UNSIGNED)
      LEFT JOIN fee_categories fc ON fc.id = fs.category_id
      WHERE CAST(fs.class_id AS UNSIGNED) = (
        SELECT class_id FROM students 
        WHERE id = ? AND school_id = ?
      )
      AND fs.school_id = ? 
      AND fs.is_active = 1
    `;
    const [structures] = await pool.query(structureSQL, [studentId, schoolId, schoolId]);

    // Fetch payment history
    const historySQL = `
      SELECT * FROM fee_collections
      WHERE school_id = ? AND student_id = ?
      ORDER BY year DESC, month DESC
    `;
    const [collections] = await pool.query(historySQL, [schoolId, studentId]);

    return res.status(200).json({
      success: true,
      message: 'Student fee history retrieved successfully',
      data: {
        student,
        structures,
        history: collections
      }
    });
  } catch (error) {
    console.error('Error fetching student fee history:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch student fee history',
      data: null
    });
  }
};

/**
 * Get fee defaulters (students with unpaid/partial fee)
 */
const getDefaulters = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { class_id, month, year } = req.query;

    const currentYear = year || new Date().getFullYear();
    const currentMonth = month || new Date().getMonth() + 1;

    let defaultersSQL = `
      SELECT 
        s.id AS student_id,
        s.student_id AS student_code,
        s.student_name,
        s.father_name,
        s.phone,
        s.class_id,
        COALESCE(fc.paid_amount, 0) AS paid_amount,
        COALESCE(fc.balance, 500.00) AS balance,
        COALESCE(fc.status, 'unpaid') AS status,
        fc.payment_date AS last_payment_date
      FROM students s
      LEFT JOIN fee_collections fc ON s.id = fc.student_id AND fc.month = ? AND fc.year = ? AND fc.school_id = ?
      WHERE s.school_id = ? AND s.status = 'active'
        AND (fc.status IS NULL OR fc.status = 'unpaid' OR fc.status = 'partial' OR fc.balance > 0)
    `;

    const queryParams = [currentMonth, currentYear, schoolId, schoolId];

    if (class_id && class_id !== 'all') {
      defaultersSQL += ` AND s.class_id = ?`;
      queryParams.push(class_id);
    }

    defaultersSQL += ` ORDER BY CAST(s.class_id AS UNSIGNED) ASC, s.student_name ASC`;

    const [rows] = await pool.query(defaultersSQL, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Fee defaulters retrieved successfully',
      data: {
        month: currentMonth,
        year: currentYear,
        total_defaulters: rows.length,
        defaulters: rows
      }
    });
  } catch (error) {
    console.error('Error fetching fee defaulters:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch fee defaulters',
      data: null
    });
  }
};

/**
 * Record a fee concession or discount for a student
 */
const createConcession = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userId = req.user?.id || 1;
    const { student_id, category_id, discount_type = 'fixed', amount, reason } = req.body;

    if (!student_id || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: 'student_id and amount are required',
        data: null
      });
    }

    const insertSQL = `
      INSERT INTO fee_concessions (school_id, student_id, category_id, discount_type, amount, reason, approved_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      student_id,
      category_id || null,
      discount_type,
      parseFloat(amount),
      reason || '',
      userId
    ]);

    return res.status(201).json({
      success: true,
      message: 'Fee concession approved successfully',
      data: {
        id: result.insertId,
        student_id,
        amount: parseFloat(amount),
        discount_type
      }
    });
  } catch (error) {
    console.error('Error creating fee concession:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to record fee concession',
      data: null
    });
  }
};

/**
 * Get dashboard financial summary stats for current month
 */
const getDashboardStats = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    // Total collected this month
    const [collectedRows] = await pool.query(
      `SELECT SUM(paid_amount) AS total FROM fee_collections WHERE school_id = ? AND month = ? AND year = ?`,
      [schoolId, currentMonth, currentYear]
    );
    const collectedThisMonth = parseFloat(collectedRows[0]?.total || 0);

    // Total pending balance this month
    const [pendingRows] = await pool.query(
      `SELECT SUM(balance) AS total FROM fee_collections WHERE school_id = ? AND month = ? AND year = ?`,
      [schoolId, currentMonth, currentYear]
    );
    const pendingThisMonth = parseFloat(pendingRows[0]?.total || 0);

    // Total defaulters count
    const [defaultersRows] = await pool.query(
      `
        SELECT COUNT(DISTINCT s.id) AS total
        FROM students s
        LEFT JOIN fee_collections fc ON s.id = fc.student_id AND fc.month = ? AND fc.year = ? AND fc.school_id = ?
        WHERE s.school_id = ? AND s.status = 'active'
          AND (fc.status IS NULL OR fc.status = 'unpaid' OR fc.status = 'partial' OR fc.balance > 0)
      `,
      [currentMonth, currentYear, schoolId, schoolId]
    );
    const defaultersCount = defaultersRows[0]?.total || 0;

    // Total concessions given this month
    const [concessionsRows] = await pool.query(
      `SELECT SUM(amount) AS total FROM fee_concessions WHERE school_id = ?`,
      [schoolId]
    );
    const concessionsTotal = parseFloat(concessionsRows[0]?.total || 0);

    // Recent 5 payments
    const [recentPayments] = await pool.query(
      `
        SELECT fc.*, s.student_name, s.student_id AS student_code
        FROM fee_collections fc
        JOIN students s ON fc.student_id = s.id
        WHERE fc.school_id = ?
        ORDER BY fc.id DESC LIMIT 5
      `,
      [schoolId]
    );

    // Total overall fee ledger collected for school
    const [ledgerRows] = await pool.query(
      `SELECT SUM(paid_amount) AS total FROM fee_collections WHERE school_id = ?`,
      [schoolId]
    );
    const totalLedgerCollected = parseFloat(ledgerRows[0]?.total || 0);

    const totalDemanded = collectedThisMonth + pendingThisMonth;
    const paidPercentage = totalDemanded > 0 ? ((collectedThisMonth / totalDemanded) * 100).toFixed(1) : '0.0';

    const todayStr = new Date().toISOString().split('T')[0];
    const todaySummary = await getDailyFeeSummary(todayStr).catch(() => ({ total_collected: 0, total_transactions: 0 }));

    return res.status(200).json({
      success: true,
      message: 'Fee dashboard metrics retrieved successfully',
      data: {
        month: currentMonth,
        year: currentYear,
        collected_this_month: collectedThisMonth,
        pending_this_month: pendingThisMonth,
        total_ledger_collected: totalLedgerCollected,
        paid_percentage: paidPercentage,
        total_defaulters: defaultersCount,
        total_concessions: concessionsTotal,
        recent_payments: recentPayments,
        today_fee_summary: todaySummary
      }
    });
  } catch (error) {
    console.error('Error fetching fee dashboard stats:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch fee dashboard metrics',
      data: null
    });
  }
};

module.exports = {
  createFeeCategory,
  getFeeCategories,
  createFeeStructure,
  getFeeStructures,
  updateFeeStructure,
  deleteFeeStructure,
  collectFee,
  getFeeCollection,
  getStudentFee,
  getDefaulters,
  createConcession,
  getDashboardStats
};
