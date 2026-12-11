const express = require('express');
const crypto = require('node:crypto');
const { getThreads, getConversation, sendMessage } =
  require('../controllers/messagesController');

const router = express.Router();

// ============================================
// AUTHENTICATION (same rules as productRoutes)
// ============================================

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
// MESSAGE ROUTES
// NOTE: /threads must be declared BEFORE /:userId
// ============================================

router.get('/threads', requireAuth, getThreads);
router.get('/:userId', requireAuth, getConversation);
router.post('/', requireAuth, requireCsrf, sendMessage);

module.exports = router;
