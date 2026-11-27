
const express = require('express');
const crypto = require('node:crypto');

const {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct
} = require('../controllers/productController');

const router = express.Router();

// Check whether the student is logged in
function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  next();
}

// Check CSRF token before modifying product data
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

// Anyone can view available products
router.get('/', getProducts);

// Only logged-in students can create products
router.post(
  '/',
  requireAuth,
  requireCsrf,
  createProduct
);

// Only the owner can update a product
router.put(
  '/:id',
  requireAuth,
  requireCsrf,
  updateProduct
);

// Only the owner can delete a product
router.delete(
  '/:id',
  requireAuth,
  requireCsrf,
  deleteProduct
);

module.exports = router;
