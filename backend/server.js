// File: backend/server.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const dotenv = require('dotenv');

// Load environment configuration
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const authRoutes = require('./routes/authRoutes');
const admissionRoutes = require('./routes/admissionRoutes');
const studentRoutes = require('./routes/studentRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const feeRoutes = require('./routes/feeRoutes');
const examRoutes = require('./routes/examRoutes');
const staffRoutes = require('./routes/staffRoutes');
const parentRoutes = require('./routes/parentRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const reportRoutes = require('./routes/reportRoutes');
const userRoutes = require('./routes/userRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const idCardRoutes = require('./routes/idCardRoutes');
const aiTestRoutes = require('./routes/aiTestRoutes');
const brandingRoutes = require('./routes/brandingRoutes');
const agentRoutes = require('./routes/agentRoutes');

const app = express();

// Custom Vendor Response Header
app.use((req, res, next) => {
  res.setHeader('X-Powered-By', 'MarkazSchool Pro (Waleed Technologies Engine v2.4)');
  next();
});

/**
 * Initialize middleware configuration for Express server
 */
const initializeMiddleware = async () => {
  try {
    // CORS configuration (MUST be placed before helmet to allow preflight OPTIONS requests)
    app.use(cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
    }));

    // Security HTTP headers with cross-origin resource policy enabled
    app.use(helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: false
    }));

    // Request body parsers
    app.use(express.json({ limit: '10mb' }));
    app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // HTTP request logger middleware
    app.use(morgan('dev'));

    // Global Rate Limiter (1000 requests per 15 minutes)
    const globalLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: process.env.NODE_ENV === 'production' ? 500 : 2000,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        return res.status(429).json({
          success: false,
          message: 'Too many requests from this IP, please try again after 15 minutes',
          data: null
        });
      }
    });

    // Strict Auth Rate Limiter (10 login attempts per 15 minutes per IP)
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 15,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        return res.status(429).json({
          success: false,
          message: 'Too many login attempts. Please wait 15 minutes before trying again.',
          data: null
        });
      }
    });

    // Serve uploaded files statically with cross-origin access (both /uploads and /api/uploads supported)
    app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
    app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));

    app.use('/api', globalLimiter);
    app.use('/api/v1/auth/login', authLimiter);
  } catch (error) {
    console.error('Middleware initialization error:', error.message);
  }
};

/**
 * Register API routes
 */
const initializeRoutes = async () => {
  try {
    // Mount authentication routes at /api/v1/auth
    app.use('/api/v1/auth', authRoutes);

    // Mount admissions routes at /api/v1/admissions
    app.use('/api/v1/admissions', admissionRoutes);

    // Mount student routes at /api/v1/students
    app.use('/api/v1/students', studentRoutes);

    // Mount attendance routes at /api/v1/attendance
    app.use('/api/v1/attendance', attendanceRoutes);

    // Mount fee routes at /api/v1/fees
    app.use('/api/v1/fees', feeRoutes);

    // Mount exam routes at /api/v1/exams
    app.use('/api/v1/exams', examRoutes);

    // Mount staff routes at /api/v1/staff
    app.use('/api/v1/staff', staffRoutes);

    // Mount parent routes at /api/v1/parent
    app.use('/api/v1/parent', parentRoutes);

    // Mount settings & white-label routes at /api/v1/settings
    app.use('/api/v1/settings', settingsRoutes);

    // Mount reports & analytics routes at /api/v1/reports
    app.use('/api/v1/reports', reportRoutes);

    // Mount user management routes at /api/v1/users
    app.use('/api/v1/users', userRoutes);

    // Mount timetable routes at /api/v1/timetable
    app.use('/api/v1/timetable', timetableRoutes);

    // Mount student ID card routes at /api/v1/idcards
    app.use('/api/v1/idcards', idCardRoutes);

    // Mount AI test generator routes at /api/v1/ai-tests
    app.use('/api/v1/ai-tests', aiTestRoutes);

    // Mount white-label branding routes at /api/v1/branding
    app.use('/api/v1/branding', brandingRoutes);

    // Mount executive AI agent routes at /api/v1/agent
    app.use('/api/v1/agent', agentRoutes);

    // Default route health check
    app.get('/', (req, res) => {
      res.json({
        success: true,
        message: 'School Management System API is running',
        data: null
      });
    });

    // 404 handler for undefined routes
    app.use((req, res) => {
      res.status(404).json({
        success: false,
        message: 'Resource not found',
        data: null
      });
    });

    // Global error handling middleware
    app.use((err, req, res, next) => {
      console.error('Global Error Handler:', err);
      res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error',
        data: null
      });
    });
  } catch (error) {
    console.error('Route initialization error:', error.message);
  }
};

/**
 * Start Express HTTP server
 */
const startServer = async () => {
  try {
    await initializeMiddleware();
    await initializeRoutes();

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
  }
};

startServer();

module.exports = app;
