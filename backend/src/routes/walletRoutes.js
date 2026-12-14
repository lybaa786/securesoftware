const express = require('express');
const crypto = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { getWallet, topUp, purchase } = require('../controllers/walletController');

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }
  next();
}

// ============================================
// CSRF PROTECTION (same rules as productRoutes)
// ============================================

// Every request that moves money must carry the
// session's CSRF token, so another website cannot
// make a logged-in student top up or buy something.

function requireCsrf(req, res, next) {
  const supplied = req.get('x-csrf-token');
  const expected = req.session?.csrfToken;

  if (
    typeof supplied !== 'string' ||
    typeof expected !== 'string' ||
    !/^[a-f0-9]{64}$/.test(supplied) ||
    !/^[a-f0-9]{64}$/.test(expected)
  ) {
    return res.status(403).json({
      error: 'Invalid security token'
    });
  }

  const matches = crypto.timingSafeEqual(
    Buffer.from(supplied, 'hex'),
    Buffer.from(expected, 'hex')
  );

  if (!matches) {
    return res.status(403).json({
      error: 'Invalid security token'
    });
  }

  next();
}

// ============================================
// RATE LIMIT FOR MONEY-MOVING REQUESTS
// ============================================

// Stricter than the general /api limit (100 per
// 15 min). Slows down scripted abuse such as
// hammering top-ups or purchase attempts.
// Keyed per logged-in user, not just per IP.

const walletWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: req => `user-${req.session.userId}`,
  message: {
    error: 'Too many wallet requests. Please try again later.'
  }
});

// ============================================
// WALLET ROUTES
// ============================================

// Every wallet route needs a logged-in user.
router.use(requireAuth);

router.get('/', getWallet);
router.post('/top-up', walletWriteLimiter, requireCsrf, topUp);
router.post(
  '/purchase/:productId',
  walletWriteLimiter,
  requireCsrf,
  purchase
);

module.exports = router;
