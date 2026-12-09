
const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');

const pool = require('../config/db');
const {
  IMAGE_DIRECTORY
} = require('../services/imageStorage');

const router = express.Router();

// ============================================
// DISPLAY AN AVAILABLE PRODUCT'S IMAGE
// ============================================

// GET /api/product-images/:productId
//
// Images are retrieved using a product ID.
// The browser cannot supply a filesystem path.

router.get('/:productId', async (req, res) => {
  const { productId } = req.params;

  if (!/^[1-9]\d*$/.test(productId)) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  const id = Number(productId);

  if (
    !Number.isSafeInteger(id) ||
    id > 2147483647
  ) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  try {
    const result = await pool.query(
      `SELECT image_filename
       FROM products
       WHERE id = $1
         AND status = 'available'`,
      [id]
    );

    const filename = result.rows[0]?.image_filename;

    if (
      typeof filename !== 'string' ||
      !/^[0-9a-f-]{36}\.jpg$/.test(filename)
    ) {
      return res.status(404).json({
        error: 'Image not found'
      });
    }

    const imagePath = path.join(
      IMAGE_DIRECTORY,
      filename
    );

    try {
      await fs.access(imagePath);
    } catch (error) {
      return res.status(404).json({
        error: 'Image not found'
      });
    }

    res.set({
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });

    return res.sendFile(imagePath);

  } catch (error) {
    console.error(
      'Product image failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load product image'
    });
  }
});

module.exports = router;