
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');

const pool = require('./config/db');

// ============================================
// IMPORT ROUTES
// ============================================

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const myListingsRoutes = require('./routes/myListingsRoutes');
const profileRoutes = require('./routes/profileRoutes');
const adminRoutes = require('./routes/adminRoutes');
const productImageRoutes = require('./routes/productImageRoutes');
const chatRoutes = require('./routes/chatRoutes');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const HOST = '127.0.0.1';

// ============================================
// REVERSE PROXY CONFIGURATION
// ============================================

// Trust the local Nginx reverse proxy.
app.set('trust proxy', 'loopback');

// ============================================
// SECURITY HEADERS
// ============================================

app.use(helmet());

// ============================================
// REQUEST BODY PARSING
// ============================================

app.use(express.json({
  limit: '10kb'
}));

// ============================================
// GENERAL API RATE LIMITING
// ============================================

// General API requests are limited to
// 100 requests per 15 minutes.
//
// Chat reading requests use a separate
// limit because the interface refreshes
// automatically every few seconds.

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,

  // Exclude GET chat requests from the
  // general API limit.
  skip: (req) => {
    return (
      req.method === 'GET' &&
      /^\/chat\/conversations(?:\/\d+\/messages)?\/?$/.test(
        req.path
      )
    );
  },

  message: {
    error: 'Too many requests. Please try again later.'
  }
}));

// ============================================
// CHAT READING RATE LIMIT
// ============================================

// Chat reading requests are limited to
// 600 requests per 15 minutes.
//
// POST requests still use the general API
// rate limiter, so sending messages and
// creating conversations remain protected.

app.use('/api/chat', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,

  skip: (req) => req.method !== 'GET',

  message: {
    error: 'Too many chat requests. Please try again later.'
  }
}));

// ============================================
// SECURE SESSION CONFIGURATION
// ============================================

if (
  typeof process.env.SESSION_SECRET !== 'string' ||
  process.env.SESSION_SECRET.length < 32
) {
  throw new Error(
    'SESSION_SECRET must contain at least 32 characters'
  );
}

const PgSession = connectPgSimple(session);

app.use(session({
  store: new PgSession({
    pool,
    tableName: 'session',
    createTableIfMissing: false,
    pruneSessionInterval: 60 * 15
  }),

  name: 'student.sid',

  secret: process.env.SESSION_SECRET,

  resave: false,
  saveUninitialized: false,

  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: 1000 * 60 * 60
  }
}));

// ============================================
// API HEALTH CHECK
// ============================================

app.get('/api/health', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Student Marketplace API is running'
  });
});

// ============================================
// AUTHENTICATION ROUTES
// ============================================

app.use('/api/auth', authRoutes);

// ============================================
// PROFILE ROUTES
// ============================================

app.use('/api/profiles', profileRoutes);

// ============================================
// ADMIN ROUTES
// ============================================

app.use('/api/admin', adminRoutes);

// ============================================
// PRODUCT IMAGE ROUTES
// ============================================

// GET /api/product-images/:productId
//
// Images are served only for available
// products, using filenames stored in
// PostgreSQL.

app.use('/api/product-images', productImageRoutes);

// ============================================
// MY LISTINGS ROUTES
// ============================================

app.use('/api/products/mine', myListingsRoutes);

// ============================================
// PRODUCT ROUTES
// ============================================

app.use('/api/products', productRoutes);

// ============================================
// LIVE CHAT ROUTES (US5.1)
// ============================================

// GET  /api/chat/conversations
// POST /api/chat/conversations
// GET  /api/chat/conversations/:id/messages
// POST /api/chat/conversations/:id/messages
//
// Authentication, CSRF protection and
// conversation permissions are handled
// by chatRoutes and chatController.

app.use('/api/chat', chatRoutes);

// ============================================
// UNKNOWN ENDPOINTS
// ============================================

// Keep this handler AFTER all valid routes.

app.use((req, res) => {
  return res.status(404).json({
    error: 'Endpoint not found'
  });
});

// ============================================
// CENTRAL ERROR HANDLER
// ============================================

app.use((error, req, res, next) => {
  console.error(
    'Unhandled server error:',
    error.code || error.message
  );

  return res.status(500).json({
    error: 'An unexpected server error occurred'
  });
});

// ============================================
// START BACKEND SERVER
// ============================================

const server = app.listen(PORT, HOST, () => {
  console.log(
    `Student Marketplace API running at http://${HOST}:${PORT}`
  );
});

server.on('error', error => {
  console.error(
    'Server startup error:',
    error.message
  );

  process.exitCode = 1;
});