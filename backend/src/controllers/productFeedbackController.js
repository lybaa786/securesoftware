const { z } = require('zod');
const pool = require('../config/db');

const reviewSchema = z.strictObject({
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(1).max(2000)
});

const commentSchema = z.strictObject({
  body: z.string().trim().min(1).max(2000)
});

function parseProductId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}

function parsePostId(value) {
  const id = String(value);
  const maxBigint = '9223372036854775807';

  if (
    !/^[1-9]\d*$/.test(id) ||
    id.length > maxBigint.length ||
    (id.length === maxBigint.length && id > maxBigint)
  ) {
    return null;
  }

  return id;
}

async function getPostableProduct(productId, userId) {
  const result = await pool.query(
    `SELECT p.seller_id, u.name AS author_name
     FROM products p
     JOIN users u ON u.id = $2
     WHERE p.id = $1 AND p.status = 'available'`,
    [productId, userId]
  );

  if (!result.rows[0]) {
    return { error: 'Product not found', status: 404 };
  }

  if (result.rows[0].seller_id === userId) {
    return {
      error: 'You cannot review or comment on your own listing',
      status: 403
    };
  }

  return result.rows[0];
}

async function listFeedback(req, res) {
  const productId = parseProductId(req.params.productId);
  if (!productId) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  try {
    const product = await pool.query(
      `SELECT id FROM products
       WHERE id = $1 AND status = 'available'`,
      [productId]
    );
    if (!product.rows[0]) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const [reviews, comments, summary] = await Promise.all([
      pool.query(
        `WITH recent AS (
           SELECT id FROM product_reviews
           WHERE product_id = $1
           ORDER BY created_at DESC, id DESC
           LIMIT 100
         ), visible AS (
           SELECT id FROM recent
           UNION
           SELECT id FROM product_reviews
           WHERE product_id = $1 AND user_id = $2
         )
         SELECT r.id, r.user_id, u.name AS author_name,
                r.rating, r.body, r.created_at, r.updated_at
         FROM product_reviews r
         JOIN users u ON u.id = r.user_id
         WHERE r.id IN (SELECT id FROM visible)
         ORDER BY r.created_at DESC, r.id DESC
         `,
        [productId, req.session?.userId || null]
      ),
      pool.query(
        `WITH recent AS (
           SELECT id FROM product_comments
           WHERE product_id = $1
           ORDER BY created_at DESC, id DESC
           LIMIT 100
         ), visible AS (
           SELECT id FROM recent
           UNION
           SELECT id FROM product_comments
           WHERE product_id = $1 AND user_id = $2
         )
         SELECT c.id, c.user_id, u.name AS author_name,
                c.body, c.created_at, c.updated_at
         FROM product_comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.id IN (SELECT id FROM visible)
         ORDER BY c.created_at DESC, c.id DESC
         `,
        [productId, req.session?.userId || null]
      ),
      pool.query(
        `SELECT COALESCE(ROUND(AVG(rating)::numeric, 1), 0)
                  AS average_rating,
                COUNT(*)::int AS review_count
         FROM product_reviews
         WHERE product_id = $1`,
        [productId]
      )
    ]);

    return res.json({
      success: true,
      reviews: reviews.rows,
      comments: comments.rows,
      summary: summary.rows[0]
    });
  } catch (error) {
    console.error('Product feedback load failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to load product feedback' });
  }
}

async function createReview(req, res) {
  const productId = parseProductId(req.params.productId);
  const validation = reviewSchema.safeParse(req.body);

  if (!productId || !validation.success) {
    return res.status(400).json({ error: 'Invalid review details' });
  }

  try {
    const product = await getPostableProduct(productId, req.session.userId);
    if (product.error) {
      return res.status(product.status).json({ error: product.error });
    }

    const result = await pool.query(
      `INSERT INTO product_reviews (product_id, user_id, rating, body)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, rating, body, created_at, updated_at`,
      [productId, req.session.userId, validation.data.rating, validation.data.body]
    );

    return res.status(201).json({
      success: true,
      review: { ...result.rows[0], author_name: product.author_name }
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'You have already reviewed this product'
      });
    }
    console.error('Product review creation failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to add review' });
  }
}

async function updateReview(req, res) {
  const productId = parseProductId(req.params.productId);
  const reviewId = parsePostId(req.params.reviewId);
  const validation = reviewSchema.safeParse(req.body);

  if (!productId || !reviewId || !validation.success) {
    return res.status(400).json({ error: 'Invalid review details' });
  }

  try {
    const result = await pool.query(
      `UPDATE product_reviews r
       SET rating = $1, body = $2, updated_at = now()
       FROM products p, users u
       WHERE r.id = $3 AND r.product_id = $4
         AND r.user_id = $5 AND p.id = r.product_id
         AND p.status = 'available' AND u.id = r.user_id
       RETURNING r.id, r.user_id, u.name AS author_name,
                 r.rating, r.body, r.created_at, r.updated_at`,
      [
        validation.data.rating,
        validation.data.body,
        reviewId,
        productId,
        req.session.userId
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Review not found' });
    }

    return res.json({ success: true, review: result.rows[0] });
  } catch (error) {
    console.error('Product review update failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to update review' });
  }
}

async function deleteReview(req, res) {
  const productId = parseProductId(req.params.productId);
  const reviewId = parsePostId(req.params.reviewId);

  if (!productId || !reviewId) {
    return res.status(400).json({ error: 'Invalid review ID' });
  }

  try {
    const result = await pool.query(
      `DELETE FROM product_reviews r
       USING products p
       WHERE r.id = $1 AND r.product_id = $2
         AND r.user_id = $3 AND p.id = r.product_id
         AND p.status = 'available'
       RETURNING r.id`,
      [reviewId, productId, req.session.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Review not found' });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('Product review deletion failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to delete review' });
  }
}

async function createComment(req, res) {
  const productId = parseProductId(req.params.productId);
  const validation = commentSchema.safeParse(req.body);

  if (!productId || !validation.success) {
    return res.status(400).json({ error: 'Invalid comment details' });
  }

  try {
    const product = await getPostableProduct(productId, req.session.userId);
    if (product.error) {
      return res.status(product.status).json({ error: product.error });
    }

    const result = await pool.query(
      `INSERT INTO product_comments (product_id, user_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, user_id, body, created_at, updated_at`,
      [productId, req.session.userId, validation.data.body]
    );

    return res.status(201).json({
      success: true,
      comment: { ...result.rows[0], author_name: product.author_name }
    });
  } catch (error) {
    console.error('Product comment creation failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to add comment' });
  }
}

async function updateComment(req, res) {
  const productId = parseProductId(req.params.productId);
  const commentId = parsePostId(req.params.commentId);
  const validation = commentSchema.safeParse(req.body);

  if (!productId || !commentId || !validation.success) {
    return res.status(400).json({ error: 'Invalid comment details' });
  }

  try {
    const result = await pool.query(
      `UPDATE product_comments c
       SET body = $1, updated_at = now()
       FROM products p, users u
       WHERE c.id = $2 AND c.product_id = $3
         AND c.user_id = $4 AND p.id = c.product_id
         AND p.status = 'available' AND u.id = c.user_id
       RETURNING c.id, c.user_id, u.name AS author_name,
                 c.body, c.created_at, c.updated_at`,
      [
        validation.data.body,
        commentId,
        productId,
        req.session.userId
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    return res.json({ success: true, comment: result.rows[0] });
  } catch (error) {
    console.error('Product comment update failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to update comment' });
  }
}

async function deleteComment(req, res) {
  const productId = parseProductId(req.params.productId);
  const commentId = parsePostId(req.params.commentId);

  if (!productId || !commentId) {
    return res.status(400).json({ error: 'Invalid comment ID' });
  }

  try {
    const result = await pool.query(
      `DELETE FROM product_comments c
       USING products p
       WHERE c.id = $1 AND c.product_id = $2
         AND c.user_id = $3 AND p.id = c.product_id
         AND p.status = 'available'
       RETURNING c.id`,
      [commentId, productId, req.session.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('Product comment deletion failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to delete comment' });
  }
}

module.exports = {
  listFeedback,
  createReview,
  updateReview,
  deleteReview,
  createComment,
  updateComment,
  deleteComment
};
