// File: backend/routes/aiTestRoutes.js

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const aiTestController = require('../controllers/aiTestController');
const { verifyToken, checkRole } = require('../middleware/auth');

// Multer storage for temporary content upload processing
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/ai_temp';
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit per file
});

/**
 * Configure routes for AI Test & Exam Generator
 */
const configureAiTestRoutes = async () => {
  try {
    // Authenticate JWT token for all AI test endpoints
    router.use(verifyToken);

    // POST /api/v1/ai-tests/generate - Auto generate test paper
    router.post(
      '/generate',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      aiTestController.generateTest
    );

    // POST /api/v1/ai-tests/generate-from-content - Content based test generation
    router.post(
      '/generate-from-content',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      upload.array('files', 5),
      aiTestController.generateFromContent
    );

    // GET /api/v1/ai-tests/queue-status/:jobId - Poll queued test job progress
    router.get(
      '/queue-status/:jobId',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      aiTestController.getQueueStatus
    );

    // GET /api/v1/ai-tests/quota-status - Fetch current school daily AI test quota usage
    router.get(
      '/quota-status',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      aiTestController.getQuotaStatus
    );

    // POST /api/v1/ai-tests/save - Save generated test paper to DB
    router.post(
      '/save',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      aiTestController.saveTest
    );

    // GET /api/v1/ai-tests/saved - Get all saved test papers for school
    router.get(
      '/saved',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      aiTestController.getSavedTests
    );

    // DELETE /api/v1/ai-tests/:id - Delete a saved test paper
    router.delete(
      '/:id',
      checkRole('super_admin', 'admin', 'principal', 'teacher'),
      aiTestController.deleteTest
    );
  } catch (error) {
    console.error('Error configuring AI test routes:', error.message);
  }
};

configureAiTestRoutes();

module.exports = router;
