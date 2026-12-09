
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

module.exports = router;
