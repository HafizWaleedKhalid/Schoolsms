// backend/tools/agentTools.js
const pool = require('../config/db');

/**
 * 1. Get Daily Attendance Summary
 */
async function getDailyAttendanceSummary(dateStr, schoolId = 1) {
  const [studentRows] = await pool.query(
    `SELECT COUNT(*) as total FROM students WHERE school_id = ? AND status = 'active'`,
    [schoolId]
  );
  const totalEnrolled = studentRows[0]?.total || 0;

  const [rows] = await pool.query(
    `SELECT status, COUNT(*) as count FROM attendance WHERE date = ? AND school_id = ? GROUP BY status`,
    [dateStr, schoolId]
  );

  let present = 0;
  let absent = 0;
  let late = 0;
  let leave = 0;

  (rows || []).forEach(r => {
    const st = String(r.status || '').toLowerCase();
    if (st === 'present') present = Number(r.count);
    if (st === 'absent') absent = Number(r.count);
    if (st === 'late') late = Number(r.count);
    if (st === 'leave') leave = Number(r.count);
  });

  const totalMarked = present + absent + late + leave;
  const rate = totalEnrolled > 0 ? ((present / totalEnrolled) * 100).toFixed(1) + '%' : '0%';

  return {
    total_enrolled_students: totalEnrolled,
    marked_records_today: totalMarked,
    present,
    absent,
    late,
    leave,
    attendance_rate: rate,
    status: totalMarked > 0 ? 'Marked' : 'Attendance Has Not Been Marked Yet Today'
  };
}

/**
 * 2. Get Today's Fee Collection Totals
 */
async function getDailyFeeSummary(dateStr, schoolId = 1) {
  const query = `
    SELECT 
      COALESCE(SUM(paid_amount), 0) as total_collected,
      COUNT(id) as total_transactions
    FROM fee_collections 
    WHERE school_id = ? AND (DATE(created_at) = ? OR DATE(payment_date) = ?)
  `;
  const [rows] = await pool.query(query, [schoolId, dateStr, dateStr]);
  const row = rows[0] || {};
  return {
    total_collected: parseFloat(row.total_collected || 0).toFixed(2),
    total_transactions: Number(row.total_transactions || 0)
  };
}

/**
 * 3. Get Top Overdue Fee Defaulters
 */
async function getTopFeeDefaulters(limit = 5, schoolId = 1) {
  const safeLimit = Math.max(1, parseInt(limit, 10) || 5);
  const query = `
    SELECT 
      s.id, 
      s.student_name, 
      CONCAT('Class ', s.class_id, ' (', COALESCE(s.section, 'A'), ')') as class_name, 
      fc.month,
      fc.year,
      COALESCE(fc.balance, 0) as due_amount 
    FROM students s
    JOIN fee_collections fc ON s.id = fc.student_id
    WHERE s.school_id = ? AND (fc.status = 'unpaid' OR fc.status = 'partial' OR fc.balance > 0)
    ORDER BY fc.balance DESC
    LIMIT ${safeLimit}
  `;
  const [rows] = await pool.query(query, [schoolId]);

  if (!rows || rows.length === 0) {
    return {
      status: 'No Defaulters Found',
      count: 0,
      message: 'All student fees are clear. No defaulters today.',
      defaulters: []
    };
  }

  const MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const enrichedRows = rows.map(r => ({
    ...r,
    overdue_month: `${MONTH_NAMES[r.month] || ('Month ' + r.month)} ${r.year}`
  }));

  return {
    status: 'Defaulters Found',
    count: enrichedRows.length,
    defaulters: enrichedRows
  };
}

module.exports = {
  getDailyAttendanceSummary,
  getDailyFeeSummary,
  getTopFeeDefaulters
};
