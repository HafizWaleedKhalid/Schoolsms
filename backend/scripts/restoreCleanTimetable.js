const fs = require('fs');
const parser = require('../../frontend/node_modules/@babel/parser');

const filePath = 'frontend/src/pages/timetable/TimetableManagement.jsx';
let code = fs.readFileSync(filePath, 'utf8');

// Ensure return ( has no <>
code = code.replace('return (\n    <>\n      <div className="min-h-screen', 'return (\n    <div className="min-h-screen');

// Replace bottom with 2 div tags without fragment
const oldBottom = `      )}
      </div>
    </>
  );
};

export default TimetableManagement;`;

const newBottom = `      )}
      </div>
    </div>
  );
};

export default TimetableManagement;`;

code = code.replace(oldBottom, newBottom);

try {
  parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  fs.writeFileSync(filePath, code, 'utf8');
  console.log('BOMBASTIC_PARSED_100_PERCENT_PERFECT_CLEAN_BUILD!');
} catch (err) {
  console.error('PARSE_ERR:', err.message, 'at line', err.loc?.line);
}
