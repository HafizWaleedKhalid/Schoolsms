// backend/routes/agentRoutes.js
const express = require('express');
const router = express.Router();
const agentController = require('../controllers/agentController');
const { verifyToken } = require('../middleware/auth');

/**
 * POST /api/v1/agent/run
 * Run Executive AI Agent prompt with database tool calling
 */
router.post('/run', verifyToken, agentController.runAdminAgent);

module.exports = router;
