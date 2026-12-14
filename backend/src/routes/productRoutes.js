
const express = require('express');
const crypto = require('node:crypto');
const multer = require('multer');

const {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  markProductSold
} = require('../controllers/productController');

const { upload } = require('../middleware/imageUpload');

const router = express.Router();

// ============================================
// AUTHENTICATION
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
// CSRF PROTECTION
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
// IMAGE UPLOAD ERROR HANDLING
// ============================================

function handleImageUpload(req, res, next) {
  upload.single('image')(req, res, error => {
    if (!error) {
      return next();
    }

    if (
      error instanceof multer.MulterError &&
      error.code === 'LIMIT_FILE_SIZE'
    ) {
      return res.status(400).json({
        error: 'Image must not exceed 2 MB'
      });
    }

    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        error: 'Invalid image upload'
      });
    }

    return res.status(400).json({
      error: 'Only JPG and PNG images are allowed'
    });
  });
}

// ============================================
// GET AVAILABLE PRODUCTS
// ============================================

// Anyone can browse available products.
router.get('/', getProducts);

// ============================================
// CREATE PRODUCT
// ============================================

// Security order:
// 1. Verify login
// 2. Verify CSRF token
// 3. Process upload
// 4. Create product
//
// JSON requests without an image still work.
// Multipart requests can include an image file.

router.post(
  '/',
  requireAuth,
  requireCsrf,
  handleImageUpload,
  createProduct
);

// ============================================
// UPDATE PRODUCT
// ============================================

// Only the product owner may edit their listing.

router.put(
  '/:id',
  requireAuth,
  requireCsrf,
  updateProduct
);

// ============================================
// DELETE PRODUCT
// ============================================

// Only the product owner may remove their listing.

router.delete(
  '/:id',
  requireAuth,
  requireCsrf,
  deleteProduct
);

// ============================================
// MARK PRODUCT AS SOLD
// ============================================

// PATCH (not DELETE) because we change one field,
// status, and keep the record.
//
// requireAuth -> must be logged in (401 if not)
// requireCsrf -> request must carry the session's
//                CSRF token (403 if not), so another
//                website cannot trigger it.

router.patch(
  '/:id/sold',
  requireAuth,
  requireCsrf,
  markProductSold
);

module.exports = router;
