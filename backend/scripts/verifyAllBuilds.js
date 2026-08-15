const fs = require('fs');
const parser = require('../../frontend/node_modules/@babel/parser');

const timetablePath = 'frontend/src/pages/timetable/TimetableManagement.jsx';
let code = fs.readFileSync(timetablePath, 'utf8');

// Replace bottom to remove extra div tag
const oldBottom = `      )}
      </div>
    </div>
    </>
  );
};`;

const newBottom = `      )}
      </div>
    </>
  );
};`;

code = code.replace(oldBottom, newBottom);

fs.writeFileSync(timetablePath, code, 'utf8');

const files = [
  'frontend/src/pages/timetable/TimetableManagement.jsx',
  'frontend/src/pages/dashboards/PrincipalDashboard.jsx'
];

let allPassed = true;

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  try {
    parser.parse(content, { sourceType: 'module', plugins: ['jsx'] });
    console.log(`[PASS] ${file}`);
  } catch (err) {
    allPassed = false;
    console.error(`[FAIL] ${file}: ${err.message} at line ${err.loc?.line}`);
  }
}

if (allPassed) {
  console.log('ALL_FILES_COMPILED_CLEANLY_100_PERCENT_SUCCESS!');
}
