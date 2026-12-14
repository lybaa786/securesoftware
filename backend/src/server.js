require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');

const pool = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const productFeedbackRoutes = require('./routes/productFeedbackRoutes');
const myListingsRoutes = require('./routes/myListingsRoutes');
const profileRoutes = require('./routes/profileRoutes');
const adminRoutes = require('./routes/adminRoutes');
const productImageRoutes = require('./routes/productImageRoutes');
const messagesRoutes = require('./routes/messagesRoutes');
const walletRoutes = require('./routes/walletRoutes');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

// ============================================
// REVERSE PROXY CONFIGURATION
// ============================================

// The backend runs behind exactly ONE proxy: the nginx
// container. nginx is on the Docker network, not on
// 127.0.0.1, so 'loopback' would ignore its
// X-Forwarded-Proto header. Express would then think the
// request was plain HTTP and refuse to send the Secure
// session cookie, which breaks login.
//
// Trusting 1 hop is safe because the backend port (5000)
// is not published to the host: only nginx can reach it.
app.set('trust proxy', 1);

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
// JSON REQUEST BODY PARSING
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
// MESSAGE ROUTES
// ============================================

app.use('/api/messages', messagesRoutes);

// ============================================
// WALLET ROUTES
// ============================================

// GET  /api/wallet                     balance + history
// POST /api/wallet/top-up              demo top-up
// POST /api/wallet/purchase/:productId buy a listing

app.use('/api/wallet', walletRoutes);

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
// Images are served only for available products.
// Filenames are looked up in PostgreSQL.

app.use('/api/product-images', productImageRoutes);

// ============================================
// MY LISTINGS ROUTES
// ============================================

app.use('/api/products/mine', myListingsRoutes);

// ============================================
// PRODUCT ROUTES
// ============================================

app.use('/api/products', productFeedbackRoutes);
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

server.on('error', error => {
  console.error(
    'Server startup error:',
    error.message
  );

  process.exitCode = 1;
});
