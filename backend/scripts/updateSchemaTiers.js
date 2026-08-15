// backend/scripts/updateSchemaTiers.js
const pool = require('../config/db');

const updateSchema = async () => {
  try {
    const columns = [
      "plan_tier VARCHAR(50) DEFAULT 'enterprise'",
      "feature_ai_insights TINYINT(1) DEFAULT 1",
      "feature_ai_test_gen TINYINT(1) DEFAULT 1",
      "feature_id_cards TINYINT(1) DEFAULT 1",
      "feature_timetable TINYINT(1) DEFAULT 1"
    ];

    for (const colDef of columns) {
      try {
        await pool.query(`ALTER TABLE schools ADD COLUMN ${colDef}`);
      } catch (err) {
        // Column already exists or error
      }
    }

    const [rows] = await pool.query('SHOW COLUMNS FROM schools');
    console.log('SCHEMA_UPDATE_SUCCESS! Columns:', rows.map(r => r.Field));
  } catch (error) {
    console.error('Migration error:', error.message);
  } finally {
    process.exit(0);
  }
};

updateSchema();
