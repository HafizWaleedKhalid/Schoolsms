const fs = require('fs');
const parser = require('../../frontend/node_modules/@babel/parser');

const filePath = 'frontend/src/pages/timetable/TimetableManagement.jsx';
let code = fs.readFileSync(filePath, 'utf8');

// Replace return ( with return ( <>
code = code.replace(
  '  return (\n    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 sm:p-6 lg:p-8">',
  '  return (\n    <>\n      <div className="min-h-screen bg-slate-900 text-slate-100 p-4 sm:p-6 lg:p-8">'
);

// Replace bottom closing tags with </>\n  );
const oldEnd = `      )}
    </div>
  );
};

export default TimetableManagement;`;

const newEnd = `      )}
    </>
  );
};

export default TimetableManagement;`;

code = code.replace(oldEnd, newEnd);

try {
  parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  fs.writeFileSync(filePath, code, 'utf8');
  console.log('FRAGMENT_FIX_APPLIED_AND_PARSED_100_PERCENT_CLEAN!');
} catch (err) {
  console.error('PARSE_ERR:', err.message, 'at line', err.loc?.line);
}
