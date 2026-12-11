
const argon2 = require('argon2');
const crypto = require('node:crypto');
const pool = require('../config/db');
const { deleteProductImage } = require('../services/imageStorage');

const {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  deleteAccountSchema
} = require('../validators/authValidator');

// STUDENT REGISTRATION
async function register(req, res) {
  const validation = registerSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Invalid registration details'
    });
  }

  const { name, email, password } = validation.data;

  try {
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id
    });

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role`,
      [name, email, passwordHash]
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      user: result.rows[0]
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Unable to register with these details'
      });
    }

    console.error('Registration error:', error.code);

    return res.status(500).json({
      error: 'Registration could not be completed'
    });
  }
}

// GENERATE CSRF TOKEN
function getCsrfToken(req, res) {
  if (!req.session) {
    return res.status(500).json({
      error: 'Session unavailable'
    });
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken =
      crypto.randomBytes(32).toString('hex');
  }

  req.session.save(error => {
    if (error) {
      console.error('CSRF session save failed');

      return res.status(500).json({
        error: 'Unable to create security token'
      });
    }

    return res.json({
      csrfToken: req.session.csrfToken
    });
  });
}

// VERIFY CSRF TOKEN
function validCsrf(req) {
  const supplied = req.get('x-csrf-token');
  const expected = req.session?.csrfToken;

  if (!supplied || !expected) {
    return false;
  }

  if (
    !/^[a-f0-9]{64}$/.test(supplied) ||
    !/^[a-f0-9]{64}$/.test(expected)
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(supplied, 'hex'),
    Buffer.from(expected, 'hex')
  );
}

// STUDENT LOGIN
async function login(req, res) {
  if (!validCsrf(req)) {
    return res.status(403).json({
      error: 'Invalid security token'
    });
  }

  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Invalid login details'
    });
  }

  const { email, password } = validation.data;

  try {
    const result = await pool.query(
      `SELECT id, name, email, role, password_hash
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    const passwordMatches = await argon2.verify(
      user.password_hash,
      password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    // Prevent session fixation
    req.session.regenerate(error => {
      if (error) {
        console.error('Session regeneration failed');

        return res.status(500).json({
          error: 'Unable to login'
        });
      }

      req.session.userId = user.id;
      req.session.csrfToken =
        crypto.randomBytes(32).toString('hex');

      req.session.save(error => {
        if (error) {
          console.error('Session save failed');

          return res.status(500).json({
            error: 'Unable to login'
          });
        }

        return res.status(200).json({
          success: true,
          message: 'Login successful',
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
          }
        });
      });
    });

  } catch (error) {
    console.error('Login error:', error.code);

    return res.status(500).json({
      error: 'Unable to login'
    });
  }
}

// CHECK CURRENT LOGIN SESSION
async function me(req, res) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Not authenticated'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, name, email, role
       FROM users
       WHERE id = $1`,
      [req.session.userId]
    );

    if (!result.rows[0]) {
      return res.status(401).json({
        error: 'Not authenticated'
      });
    }

    return res.json({
      success: true,
      user: result.rows[0]
    });

  } catch (error) {
    console.error('Profile error:', error.code);

    return res.status(500).json({
      error: 'Unable to load account'
    });
  }
}

// CHANGE THE PASSWORD FOR THE AUTHENTICATED ACCOUNT
async function changePassword(req, res) {
  if (!validCsrf(req)) {
    return res.status(403).json({
      error: 'Invalid security token'
    });
  }

  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  const validation = changePasswordSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Invalid password details'
    });
  }

  const { currentPassword, newPassword } = validation.data;

  try {
    const result = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.session.userId]
    );
    const user = result.rows[0];

    if (
      !user ||
      !(await argon2.verify(user.password_hash, currentPassword))
    ) {
      return res.status(401).json({
        error: 'Current password is incorrect'
      });
    }

    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id
    });

    await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [passwordHash, req.session.userId]
    );

    return res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Password change error:', error.code);

    return res.status(500).json({
      error: 'Unable to change password'
    });
  }
}

// DELETE THE AUTHENTICATED ACCOUNT WHILE KEEPING MESSAGE HISTORY
async function deleteAccount(req, res) {
  if (!validCsrf(req)) {
    return res.status(403).json({
      error: 'Invalid security token'
    });
  }

  if (!req.session?.userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  const validation = deleteAccountSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Invalid account deletion details'
    });
  }

  const { currentPassword } = validation.data;
  const client = await pool.connect();
  let productImages = [];

  try {
    await client.query('BEGIN');

    const result = await client.query(
      'SELECT password_hash FROM users WHERE id = $1 FOR UPDATE',
      [req.session.userId]
    );
    const user = result.rows[0];

    if (
      !user ||
      !(await argon2.verify(user.password_hash, currentPassword))
    ) {
      await client.query('ROLLBACK');

      return res.status(401).json({
        error: 'Current password is incorrect'
      });
    }

    const listings = await client.query(
      'SELECT image_filename FROM products WHERE seller_id = $1',
      [req.session.userId]
    );
    productImages = listings.rows
      .map(listing => listing.image_filename)
      .filter(Boolean);

    await client.query(
      'DELETE FROM products WHERE seller_id = $1',
      [req.session.userId]
    );

    await client.query(
      `UPDATE users
       SET name = 'Deleted user',
           email = $1,
           password_hash = $2,
           role = 'student'
       WHERE id = $3`,
      [
        `deleted-${crypto.randomUUID()}@deleted.invalid`,
        await argon2.hash(crypto.randomBytes(32).toString('hex'), {
          type: argon2.argon2id
        }),
        req.session.userId
      ]
    );

    await client.query(
      `DELETE FROM "session"
       WHERE sess->>'userId' = $1`,
      [String(req.session.userId)]
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Account deletion error:', error.code);

    return res.status(500).json({
      error: 'Unable to delete account'
    });
  } finally {
    client.release();
  }

  let cleanupWarning = '';

  try {
    await Promise.all(productImages.map(deleteProductImage));
  } catch (error) {
    console.error('Account image cleanup failed:', error.message);
    cleanupWarning =
      ' Your account was deleted, but some listing images could not be removed.';
  }

  req.session.destroy(error => {
    if (error) {
      console.error('Deleted account session cleanup failed');
    }

    res.clearCookie('student.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production'
    });

    return res.json({
      success: true,
      message: `Account deleted. Your listings were removed; messages remain with your name shown as "Deleted user".${cleanupWarning}`
    });
  });
}

// STUDENT LOGOUT
function logout(req, res) {
  if (!validCsrf(req)) {
    return res.status(403).json({
      error: 'Invalid security token'
    });
  }

  req.session.destroy(error => {
    if (error) {
      console.error('Logout error');

      return res.status(500).json({
        error: 'Unable to logout'
      });
    }

    res.clearCookie('student.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production'
    });

    return res.json({
      success: true,
      message: 'Logout successful'
    });
  });
}

module.exports = {
  register,
  getCsrfToken,
  login,
  me,
  changePassword,
  deleteAccount,
  logout
};
