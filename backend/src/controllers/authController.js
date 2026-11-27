
const argon2 = require('argon2');
const crypto = require('node:crypto');
const pool = require('../config/db');

const {
  registerSchema,
  loginSchema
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
  logout
};
