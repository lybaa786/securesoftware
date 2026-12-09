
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
const profileRoutes = require('./routes/profileRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const HOST = '127.0.0.1';

// ============================================
// REVERSE PROXY
// ============================================

// Trust only the local Nginx proxy.
// HTTPS is available at https://localhost:8443.
app.set('trust proxy', 'loopback');

// ============================================
// SESSION SECRET VALIDATION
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
// SECURITY HEADERS
// ============================================

app.use(helmet());

// ============================================
// JSON REQUEST BODY
// ============================================

app.use(express.json({
  limit: '10kb'
}));

// ============================================
// API RATE LIMITING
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
// POSTGRESQL SESSION STORAGE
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

// GET /api/profiles/me
// GET /api/profiles/:id

app.use('/api/profiles', profileRoutes);

// ============================================
// ADMIN ROUTES
// ============================================

// GET /api/admin/dashboard
//
// adminRoutes.js checks the account's role
// directly in PostgreSQL on every request.
//
// Ordinary students must receive 403 Forbidden.

app.use('/api/admin', adminRoutes);

// ============================================
// MY LISTINGS ROUTES
// ============================================

// GET /api/products/mine
//
// This must come before the general product routes.

app.use('/api/products/mine', myListingsRoutes);

// ============================================
// PRODUCT ROUTES
// ============================================

// GET    /api/products
// POST   /api/products
// PUT    /api/products/:id
// DELETE /api/products/:id

app.use('/api/products', productRoutes);

// ============================================
// UNKNOWN ENDPOINTS
// ============================================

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

// ============================================
// SERVER STARTUP ERROR HANDLING
// ============================================

server.on('error', error => {
  console.error(
    'Server startup error:',
    error.message
  );

  process.exitCode = 1;
});
