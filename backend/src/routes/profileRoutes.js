
const express = require('express');
const pool = require('../config/db');

const router = express.Router();

// ============================================
// REQUIRE LOGIN FOR ALL PROFILE ROUTES
// ============================================

router.use((req, res, next) => {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  next();
});

// ============================================
// VALIDATE USER ID
// ============================================

function parseUserId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    return null;
  }

  const id = Number(value);

  if (
    !Number.isSafeInteger(id) ||
    id > 2147483647
  ) {
    return null;
  }

  return id;
}

// ============================================
// LOAD PROFILE AND ACTIVE LISTINGS
// ============================================

async function loadProfile(userId, includePrivate) {
  // Only the account owner receives their email.
  // Public profiles contain no private email.

  const userQuery = includePrivate
    ? `SELECT id, name, email
       FROM users
       WHERE id = $1`
    : `SELECT id, name
       FROM users
       WHERE id = $1`;

  const userResult = await pool.query(
    userQuery,
    [userId]
  );

  if (userResult.rows.length === 0) {
    return null;
  }

  // Include image_filename for product photos.
  // Only available listings are returned.

  const listingsResult = await pool.query(
    `SELECT
       id,
       seller_id,
       category_id,
       title,
       description,
       price,
       condition,
       image_filename,
       created_at
     FROM products
     WHERE seller_id = $1
       AND status = 'available'
     ORDER BY created_at DESC, id DESC`,
    [userId]
  );

  return {
    user: userResult.rows[0],
    products: listingsResult.rows
  };
}

// ============================================
// MY PRIVATE PROFILE
// ============================================

// GET /api/profiles/me
//
// Shows the logged-in student's details,
// including their own email and active listings.

router.get('/me', async (req, res) => {
  try {
    const profile = await loadProfile(
      req.session.userId,
      true
    );

    if (!profile) {
      return res.status(404).json({
        error: 'Profile not found'
      });
    }

    return res.status(200).json({
      success: true,
      ...profile
    });

  } catch (error) {
    console.error(
      'My profile failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load profile'
    });
  }
});

// ============================================
// PUBLIC STUDENT PROFILE
// ============================================

// GET /api/profiles/:id
//
// Other logged-in students may view the user's
// name and available product listings.
//
// Private email addresses are never returned
// from this endpoint.

router.get('/:id', async (req, res) => {
  const userId = parseUserId(req.params.id);

  if (!userId) {
    return res.status(400).json({
      error: 'Invalid profile ID'
    });
  }

  try {
    const profile = await loadProfile(
      userId,
      false
    );

    if (!profile) {
      return res.status(404).json({
        error: 'Profile not found'
      });
    }

    return res.status(200).json({
      success: true,
      ...profile
    });

  } catch (error) {
    console.error(
      'Public profile failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load profile'
    });
  }
});

module.exports = router;