const crypto = require('node:crypto');
const express = require('express');
const { rateLimit } = require('express-rate-limit');

const {
  listFeedback,
  createReview,
  updateReview,
  deleteReview,
  createComment,
  updateComment,
  deleteComment
} = require('../controllers/productFeedbackController');

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

function requireCsrf(req, res, next) {
  const supplied = req.get('x-csrf-token');
  const expected = req.session?.csrfToken;

  if (
    typeof supplied !== 'string' ||
    typeof expected !== 'string' ||
    !/^[a-f0-9]{64}$/.test(supplied) ||
    !/^[a-f0-9]{64}$/.test(expected)
  ) {
    return res.status(403).json({ error: 'Invalid security token' });
  }

  if (!crypto.timingSafeEqual(
    Buffer.from(supplied, 'hex'),
    Buffer.from(expected, 'hex')
  )) {
    return res.status(403).json({ error: 'Invalid security token' });
  }

  next();
}

const feedbackWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many feedback changes. Please try again later.'
  }
});

router.get('/:productId/feedback', listFeedback);

router.post(
  '/:productId/feedback/reviews',
  requireAuth,
  requireCsrf,
  feedbackWriteLimiter,
  createReview
);
router.put(
  '/:productId/feedback/reviews/:reviewId',
  requireAuth,
  requireCsrf,
  feedbackWriteLimiter,
  updateReview
);
router.delete(
  '/:productId/feedback/reviews/:reviewId',
  requireAuth,
  requireCsrf,
  feedbackWriteLimiter,
  deleteReview
);

router.post(
  '/:productId/feedback/comments',
  requireAuth,
  requireCsrf,
  feedbackWriteLimiter,
  createComment
);
router.put(
  '/:productId/feedback/comments/:commentId',
  requireAuth,
  requireCsrf,
  feedbackWriteLimiter,
  updateComment
);
router.delete(
  '/:productId/feedback/comments/:commentId',
  requireAuth,
  requireCsrf,
  feedbackWriteLimiter,
  deleteComment
);

module.exports = router;
