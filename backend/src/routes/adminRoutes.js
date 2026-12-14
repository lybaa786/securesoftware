
const express = require('express');
const pool = require('../config/db');

const router = express.Router();

// ============================================
// ADMIN AUTHENTICATION AND AUTHORISATION
// ============================================

// Never trust the role supplied by the frontend.
// Check the current user's role in PostgreSQL
// on every admin request.

async function requireAdmin(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  try {
    const result = await pool.query(
      `SELECT role
       FROM users
       WHERE id = $1`,
      [req.session.userId]
    );

    if (
      result.rows.length === 0 ||
      result.rows[0].role !== 'admin'
    ) {
      return res.status(403).json({
        error: 'Admin access required'
      });
    }

    next();
  } catch (error) {
    console.error(
      'Admin authorisation failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to verify admin permissions'
    });
  }
}

// Protect every route in this router.
router.use(requireAdmin);

// ============================================
// ADMIN DASHBOARD
// ============================================

// GET /api/admin/dashboard

router.get('/dashboard', async (req, res) => {
  try {
    const usersResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM users`
    );

    const studentsResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM users
       WHERE role = 'student'`
    );

    const adminsResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM users
       WHERE role = 'admin'`
    );

    const productsResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM products
       WHERE status = 'available'`
    );

    return res.status(200).json({
      success: true,
      dashboard: {
        totalUsers: usersResult.rows[0].total,
        totalStudents: studentsResult.rows[0].total,
        totalAdmins: adminsResult.rows[0].total,
        activeListings: productsResult.rows[0].total
      }
    });
  } catch (error) {
    console.error(
      'Admin dashboard failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load admin dashboard'
    });
  }
});

// ============================================
// VALIDATE PRODUCT IDS
// ============================================

function parseProductId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    return null;
  }

  const id = Number(value);

  if (!Number.isSafeInteger(id) || id > 2147483647) {
    return null;
  }

  return id;
}

// ============================================
// LIST ALL LISTINGS FOR MODERATION
// ============================================

// GET /api/admin/products
//
// Returns every listing that has not already been
// removed, including sold ones, with seller details
// so the admin can see who posted it.

router.get('/products', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.price,
         p.status,
         p.created_at,
         u.id    AS seller_id,
         u.name  AS seller_name,
         u.email AS seller_email
       FROM products p
       JOIN users u ON u.id = p.seller_id
       WHERE p.status <> 'removed'
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT 200`
    );

    return res.status(200).json({
      success: true,
      products: result.rows
    });
  } catch (error) {
    console.error(
      'Admin product list failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load listings'
    });
  }
});

// ============================================
// REMOVE A LISTING
// ============================================

// PATCH /api/admin/products/:id/remove
//
// Soft delete: sets status = 'removed' so the
// listing disappears from the marketplace but
// the record is kept in the database.

router.patch('/products/:id/remove', async (req, res) => {
  const productId = parseProductId(req.params.id);

  if (!productId) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  try {
    const result = await pool.query(
      `UPDATE products
       SET status = 'removed'
       WHERE id = $1
         AND status <> 'removed'
       RETURNING id`,
      [productId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Listing not found or already removed'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Listing removed'
    });
  } catch (error) {
    console.error(
      'Admin remove listing failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to remove listing'
    });
  }
});

module.exports = router;
