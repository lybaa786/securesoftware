
const express = require('express');
const crypto = require('crypto');

const {
  getConversations,
  createConversation,
  getMessages,
  sendMessage
} = require('../controllers/chatController');

const router = express.Router();

// ============================================
// AUTHENTICATION
// ============================================

// Only logged-in students can use chat.
function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  next();
}

// ============================================
// CSRF PROTECTION
// ============================================

// Protect requests that create conversations
// or send messages.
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
// CHAT ROUTES
// ============================================

// List conversations belonging to the student.
router.get(
  '/conversations',
  requireAuth,
  getConversations
);

// Start a conversation about a product.
router.post(
  '/conversations',
  requireAuth,
  requireCsrf,
  createConversation
);

// Read messages in an existing conversation.
router.get(
  '/conversations/:id/messages',
  requireAuth,
  getMessages
);

// Send a message in an existing conversation.
router.post(
  '/conversations/:id/messages',
  requireAuth,
  requireCsrf,
  sendMessage
);

module.exports = router;