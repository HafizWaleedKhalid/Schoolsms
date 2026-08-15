// File: backend/scripts/testReports.js

const pool = require('../config/db');

const testReportQueries = async () => {
  try {
    const schoolId = 1;
    console.log('--- Testing Report SQL Queries ---');

    // 1. Students Report Query
    const [students] = await pool.query(
      `SELECT COUNT(*) AS total_students, SUM(CASE WHEN s.status = 'active' THEN 1 ELSE 0 END) AS active_students FROM students s WHERE s.school_id = ?`,
      [schoolId]
    );
    console.log('1. Student Count Query Success:', students[0]);

    // 2. Attendance Report Query
    const [att] = await pool.query(
      `SELECT s.class_id, COUNT(DISTINCT s.id) AS total_students FROM students s WHERE s.school_id = ? GROUP BY s.class_id`,
      [schoolId]
    );
    console.log('2. Attendance Class Query Success:', att.length, 'classes found');

    // 3. Fee Report Query
    const [fees] = await pool.query(
      `SELECT SUM(fc.paid_amount) AS total_collected, SUM(fc.balance) AS total_pending FROM fee_collections fc WHERE fc.school_id = ?`,
      [schoolId]
    );
    console.log('3. Fee Collection Query Success:', fees[0]);

    // 4. Exam Report Query
    const [exams] = await pool.query(
      `SELECT e.id, e.name, e.term, YEAR(e.start_date) AS year FROM exams e WHERE e.school_id = ?`,
      [schoolId]
    );
    console.log('4. Exam Query Success:', exams.length, 'exams found');

    // 5. Staff Report Query
    const [staff] = await pool.query(
      `SELECT COUNT(*) AS total_staff, SUM(st.salary) AS total_payroll FROM staff st WHERE st.school_id = ?`,
      [schoolId]
    );
    console.log('5. Staff Query Success:', staff[0]);

    console.log('All Report Queries Verified Cleanly!');
    process.exit(0);
  } catch (error) {
    console.error('Report SQL Test Error:', error);
    process.exit(1);
  }
};

testReportQueries();
