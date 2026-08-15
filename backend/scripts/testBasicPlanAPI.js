// backend/scripts/testBasicPlanAPI.js
const pool = require('../config/db');

async function runTest() {
  try {
    // 1. Update School #2 and School #3 to Basic Plan in MySQL
    await pool.query(`
      UPDATE schools SET 
        plan_tier = 'basic',
        feature_ai_insights = 0,
        feature_ai_test_gen = 0,
        feature_id_cards = 0,
        feature_timetable = 0
      WHERE id IN (2, 3)
    `);

    // 2. Fetch resulting MySQL rows
    const [schools] = await pool.query(`
      SELECT 
        id, name, plan_tier, 
        feature_ai_insights, feature_ai_test_gen, 
        feature_id_cards, feature_timetable 
      FROM schools 
      WHERE id IN (2, 3)
    `);

    console.log('=== EMPIRICAL MYSQL DATABASE TEST RESULTS ===');
    console.log(JSON.stringify(schools, null, 2));

  } catch (err) {
    console.error('Test error:', err);
  } finally {
    process.exit(0);
  }
}

runTest();
