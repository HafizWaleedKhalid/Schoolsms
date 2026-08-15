// backend/config/roles.js

/**
 * Role-based permissions mapping allowed modules for each system role
 */
const roles = {
  super_admin: [
    'dashboard',
    'schools',
    'users',
    'academics',
    'students',
    'teachers',
    'attendance',
    'examinations',
    'finance',
    'library',
    'transport',
    'hostel',
    'noticeboard',
    'reports',
    'settings',
    'audit_logs'
  ],
  principal: [
    'dashboard',
    'users',
    'academics',
    'students',
    'teachers',
    'attendance',
    'examinations',
    'finance',
    'library',
    'transport',
    'hostel',
    'noticeboard',
    'reports',
    'settings'
  ],
  admin: [
    'dashboard',
    'users',
    'academics',
    'students',
    'teachers',
    'attendance',
    'examinations',
    'finance',
    'library',
    'transport',
    'hostel',
    'noticeboard',
    'reports'
  ],
  accountant: [
    'dashboard',
    'finance',
    'students',
    'reports',
    'noticeboard'
  ],
  teacher: [
    'dashboard',
    'academics',
    'students',
    'attendance',
    'examinations',
    'noticeboard',
    'reports'
  ],
  librarian: [
    'dashboard',
    'library',
    'students',
    'noticeboard'
  ],
  parent: [
    'dashboard',
    'students',
    'attendance',
    'examinations',
    'finance',
    'noticeboard'
  ],
  student: [
    'dashboard',
    'academics',
    'attendance',
    'examinations',
    'library',
    'noticeboard'
  ]
};

/**
 * Check if a role has access to a specific module
 * @param {string} role - User role
 * @param {string} moduleName - Module name to verify
 * @returns {boolean} True if role is permitted
 */
const hasModuleAccess = async (role, moduleName) => {
  try {
    if (!role || !roles[role]) {
      return false;
    }
    return roles[role].includes(moduleName);
  } catch (error) {
    return false;
  }
};

module.exports = {
  roles,
  hasModuleAccess
};
