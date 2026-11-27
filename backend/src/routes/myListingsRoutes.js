
const express = require('express');
const pool = require('../config/db');

const router = express.Router();

// GET /api/products/mine
// Only return products belonging to the logged-in user.
router.get('/', async (req, res) => {
  const sellerId = req.session?.userId;

  if (!sellerId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  try {
    const result = await pool.query(
      `SELECT
         id,
         seller_id,
         category_id,
         title,
         description,
         price,
         condition,
         status,
         created_at
       FROM products
       WHERE seller_id = $1
         AND status = 'available'
       ORDER BY created_at DESC, id DESC`,
      [sellerId]
    );

    return res.status(200).json({
      success: true,
      products: result.rows
    });
  } catch (error) {
    console.error(
      'Unable to load own listings:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load your listings'
    });
  }
});

module.exports = router;
