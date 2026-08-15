// backend/routes/userRoutes.js

const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken, checkRole } = require('../middleware/auth');

// Apply JWT authentication to all user management routes
router.use(verifyToken);

// GET /api/v1/users/profile - Get current user profile (all roles)
router.get('/profile', userController.getProfile);

// PUT /api/v1/users/profile/password - Change own password (all roles)
router.put('/profile/password', userController.updateOwnPassword);

// POST /api/v1/users - Create new user account
router.post(
  '/',
  checkRole('super_admin', 'admin', 'principal'),
  userController.createUser
);

// GET /api/v1/users - Get all users with search, filters & pagination
router.get(
  '/',
  checkRole('super_admin', 'admin', 'principal'),
  userController.getAllUsers
);

// GET /api/v1/users/:id - Get single user by ID
router.get(
  '/:id',
  checkRole('super_admin', 'admin', 'principal'),
  userController.getUserById
);

// PUT /api/v1/users/:id - Update user details (name, role, status)
router.put(
  '/:id',
  checkRole('super_admin', 'admin', 'principal'),
  userController.updateUser
);

// PUT /api/v1/users/:id/password - Reset user password
router.put(
  '/:id/password',
  checkRole('super_admin', 'admin', 'principal'),
  userController.resetPassword
);

// PUT /api/v1/users/:id/status - Toggle user active/inactive status
router.put(
  '/:id/status',
  checkRole('super_admin', 'admin', 'principal'),
  userController.toggleUserStatus
);

// DELETE /api/v1/users/:id - Delete user (Super Admin only)
router.delete(
  '/:id',
  checkRole('super_admin'),
  userController.deleteUser
);

module.exports = router;
