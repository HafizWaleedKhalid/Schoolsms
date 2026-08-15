// File: backend/routes/brandingRoutes.js

const express = require('express');
const router = express.Router();
const brandingController = require('../controllers/brandingController');
const { verifyToken, checkRole } = require('../middleware/auth');

// Apply JWT authentication middleware to all branding routes
router.use(verifyToken);

// Public branding config endpoint (authenticated users)
router.get('/config', brandingController.getBrandingConfig);

// Admin-only branding customization endpoints
router.post(
  '/colors',
  checkRole('super_admin', 'admin'),
  brandingController.updateColors
);

router.post(
  '/portal-info',
  checkRole('super_admin', 'admin'),
  brandingController.updatePortalInfo
);

router.get('/email-templates', brandingController.getEmailTemplates);
router.post(
  '/email-templates',
  checkRole('super_admin', 'admin'),
  brandingController.saveEmailTemplate
);

router.get('/sms-templates', brandingController.getSmsTemplates);
router.post(
  '/sms-templates',
  checkRole('super_admin', 'admin'),
  brandingController.saveSmsTemplate
);

router.get('/certificate-template', brandingController.getCertificateTemplate);
router.post(
  '/certificate-template',
  checkRole('super_admin', 'admin'),
  brandingController.saveCertificateTemplate
);

module.exports = router;
