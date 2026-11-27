
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');

const pool = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const myListingsRoutes = require('./routes/myListingsRoutes');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const HOST = '127.0.0.1';

// ============================================
// Reverse Proxy Configuration
// ============================================

// Trust only the local Nginx reverse proxy.
// Nginx provides HTTPS on https://localhost:8443.
app.set('trust proxy', 'loopback');

// ============================================
// Session Secret Validation
// ============================================

if (
  !process.env.SESSION_SECRET ||
  process.env.SESSION_SECRET.length < 32
) {
  throw new Error(
    'SESSION_SECRET must contain at least 32 characters'
  );
}

// ============================================
// Security Headers
// ============================================

app.use(helmet());

// ============================================
// JSON Request Body Parsing
// ============================================

app.use(express.json({
  limit: '10kb'
}));

// ============================================
// API Rate Limiting
// ============================================

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please try again later.'
  }
}));

// ============================================
// PostgreSQL Session Storage
// ============================================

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
// API Health Check
// ============================================

app.get('/api/health', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Student Marketplace API is running'
  });
});

// ============================================
// Authentication Routes
// ============================================

// Registration, login, logout, session and CSRF.
app.use('/api/auth', authRoutes);

// ============================================
// My Listings Routes
// ============================================

// Must come before the general product routes.
//
// GET /api/products/mine
//
// The My Listings route identifies the seller
// using the authenticated PostgreSQL session,
// not a user ID supplied by the browser.

app.use('/api/products/mine', myListingsRoutes);

// ============================================
// Product Routes
// ============================================

// GET    /api/products
// POST   /api/products
// PUT    /api/products/:id
// DELETE /api/products/:id
//
// Existing authentication, CSRF and ownership
// protection remain in productRoutes.js.

app.use('/api/products', productRoutes);

// ============================================
// Unknown Endpoints
// ============================================

app.use((req, res) => {
  return res.status(404).json({
    error: 'Endpoint not found'
  });
});

// ============================================
// Central Error Handler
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
// Start Backend Server
// ============================================

const server = app.listen(PORT, HOST, () => {
  console.log(
    `Student Marketplace API running at http://${HOST}:${PORT}`
  );
});

// ============================================
// Server Startup Error Handling
// ============================================

server.on('error', error => {
  console.error(
    'Server startup error:',
    error.message
  );

  process.exitCode = 1;
});