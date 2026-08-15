const fs = require('fs');
const parser = require('../../frontend/node_modules/@babel/parser');

const filePath = 'frontend/src/pages/timetable/TimetableManagement.jsx';
let code = fs.readFileSync(filePath, 'utf8');

// Ensure return ( is wrapped in <> and </>
code = code.replace('  return (\n    <div className="min-h-screen', '  return (\n    <>\n      <div className="min-h-screen');

const targetOld = `      )}
    </div>
  );
};

export default TimetableManagement;`;

const targetNew = `      )}
        </div>
      </div>
    </>
  );
};

export default TimetableManagement;`;

code = code.replace(targetOld, targetNew);

try {
  parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  fs.writeFileSync(filePath, code, 'utf8');
  console.log('SUCCESSFULLY_PARSED_AND_SAVED_100_PERCENT_CLEAN!');
} catch (err) {
  console.error('PARSE_ERR:', err.message, 'at line', err.loc?.line);
}
