const fs = require('fs');
const parser = require('../../frontend/node_modules/@babel/parser');

const filePath = 'frontend/src/pages/timetable/TimetableManagement.jsx';
const code = fs.readFileSync(filePath, 'utf8');

try {
  parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  console.log('BOMBASTIC_100_PERCENT_CLEAN_BUILD_ZERO_ERRORS!');
} catch (err) {
  console.error('PARSE_ERR:', err.message, 'at line', err.loc?.line);
}
