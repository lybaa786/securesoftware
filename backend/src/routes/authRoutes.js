
const express = require('express');
const { rateLimit } = require('express-rate-limit');

const {
  register,
  getCsrfToken,
  login,
  me,
  logout
} = require('../controllers/authController');

const router = express.Router();

// Limit repeated login attempts
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts. Please try again later.'
  }
});

// Student registration
router.post('/register', register);

// Generate CSRF security token
router.get('/csrf', getCsrfToken);

// Student login
router.post('/login', loginLimiter, login);

// Check the currently logged-in user
router.get('/me', me);

// Student logout
router.post('/logout', logout);

// Export router for server.js
module.exports = router;
