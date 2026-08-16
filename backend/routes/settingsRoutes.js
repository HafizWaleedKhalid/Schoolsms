// File: backend/routes/settingsRoutes.js

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const settingsController = require('../controllers/settingsController');
const { verifyToken, checkRole } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/school';
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

/**
 * Configure routes for Settings & White Label Module
 */
const configureSettingsRoutes = async () => {
  try {
    // Authenticate JWT token for all settings endpoints
    router.use(verifyToken);

    // GET /api/v1/settings - Get school settings (admin, principal, super_admin)
    router.get(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      settingsController.getSchoolSettings
    );

    // PUT /api/v1/settings - Update general school settings (admin, principal)
    router.put(
      '/',
      checkRole('super_admin', 'admin', 'principal'),
      settingsController.updateSchoolSettings
    );

    // POST /api/v1/settings/logo - Upload school logo image (admin, principal)
    router.post(
      '/logo',
      verifyToken,
      checkRole('super_admin', 'admin', 'principal'),
      upload.single('logo'),
      settingsController.uploadLogo
    );

    // POST /api/v1/settings/stamp - Upload school official stamp image (admin, principal)
    router.post(
      '/stamp',
      verifyToken,
      checkRole('super_admin', 'admin', 'principal'),
      upload.single('stamp'),
      settingsController.uploadStamp
    );

    // POST /api/v1/settings/signature - Upload principal signature image (admin, principal)
    router.post(
      '/signature',
      verifyToken,
      checkRole('super_admin', 'admin', 'principal'),
      upload.single('signature'),
      settingsController.uploadSignature
    );

    // GET /api/v1/settings/license - Check license status and remaining days (super_admin)
    router.get(
      '/license',
      checkRole('super_admin'),
      settingsController.checkLicense
    );

    // PUT /api/v1/settings/license - Update license key and expiry (super_admin)
    router.put(
      '/license',
      checkRole('super_admin'),
      settingsController.updateLicense
    );

    // GET /api/v1/settings/all-schools - Fetch all tenant schools & feature flags (super_admin)
    router.get(
      '/all-schools',
      checkRole('super_admin'),
      settingsController.getAllSchools
    );

    // PUT /api/v1/settings/schools/:id/features - Update feature flags for a tenant school (super_admin)
    router.put(
      '/schools/:id/features',
      checkRole('super_admin'),
      settingsController.updateSchoolFeatures
    );

    // DELETE /api/v1/settings/schools/:id - Delete a tenant school (super_admin)
    router.delete(
      '/schools/:id',
      checkRole('super_admin'),
      settingsController.deleteSchool
    );

    // POST /api/v1/settings/schools - Register a new client school (super_admin)
    router.post(
      '/schools',
      checkRole('super_admin'),
      settingsController.createSchool
    );

    // POST /api/v1/settings/schools/provision - Single-step provision school & principal account (super_admin)
    router.post(
      '/schools/provision',
      checkRole('super_admin'),
      settingsController.provisionSchool
    );

    // GET /api/v1/settings/audit-logs - System action audit logs (super_admin)
    router.get(
      '/audit-logs',
      checkRole('super_admin'),
      settingsController.getAuditLogs
    );

    // PUT /api/v1/settings/schools/:id/renew - Renew school license (super_admin)
    router.put(
      '/schools/:id/renew',
      checkRole('super_admin'),
      settingsController.renewSchoolLicense
    );

    // PUT /api/v1/settings/schools/:id/status - Toggle school access status (super_admin)
    router.put(
      '/schools/:id/status',
      checkRole('super_admin'),
      settingsController.toggleSchoolStatus
    );

    // GET /api/v1/settings/schools/:id/backup - Export JSON backup of tenant school (super_admin, principal, admin)
    router.get(
      '/schools/:id/backup',
      checkRole('super_admin', 'principal', 'admin'),
      settingsController.exportSchoolBackup
    );

    // POST /api/v1/settings/schools/:id/restore - Import/Restore JSON backup of tenant school (super_admin, principal, admin)
    router.post(
      '/schools/:id/restore',
      checkRole('super_admin', 'principal', 'admin'),
      settingsController.restoreSchoolBackup
    );

    // GET & PUT /api/v1/settings/system-config - System integration keys (super_admin)
    router.get(
      '/system-config',
      checkRole('super_admin'),
      settingsController.getSystemConfig
    );
    router.put(
      '/system-config',
      checkRole('super_admin'),
      settingsController.updateSystemConfig
    );

  } catch (error) {
    console.error('Error configuring settings routes:', error.message);
  }
};

configureSettingsRoutes();

module.exports = router;
