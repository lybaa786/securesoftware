
const { z } = require('zod');
const pool = require('../config/db');

// Validate product details
const productSchema = z.strictObject({
  category_id: z.number().int().positive(),

  title: z.string()
    .trim()
    .min(3)
    .max(150),

  description: z.string()
    .trim()
    .min(1)
    .max(2000),

  price: z.number()
    .finite()
    .positive()
    .max(99999999.99),

  condition: z.enum([
    'New',
    'Like new',
    'Good',
    'Used'
  ])
});

// Validate product IDs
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

// GET /api/products
// Public: view available products
async function getProducts(req, res) {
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
       WHERE status = 'available'
       ORDER BY created_at DESC, id DESC
       LIMIT 100`
    );

    return res.status(200).json({
      success: true,
      products: result.rows
    });

  } catch (error) {
    console.error('Fetch products failed:', error.code);

    return res.status(500).json({
      error: 'Unable to load products'
    });
  }
}

// POST /api/products
// Authenticated students: create a product
async function createProduct(req, res) {
  const validation = productSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Invalid product details'
    });
  }

  const {
    category_id,
    title,
    description,
    price,
    condition
  } = validation.data;

  // Never trust seller_id from the browser.
  // Get the seller identity from the login session.
  const sellerId = req.session.userId;

  try {
    const result = await pool.query(
      `INSERT INTO products (
         seller_id,
         category_id,
         title,
         description,
         price,
         condition
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        sellerId,
        category_id,
        title,
        description,
        price,
        condition
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product: result.rows[0]
    });

  } catch (error) {
    if (error.code === '23503') {
      return res.status(400).json({
        error: 'Invalid category'
      });
    }

    if (
      error.code === '23514' ||
      error.code === '22003'
    ) {
      return res.status(400).json({
        error: 'Invalid product details'
      });
    }

    console.error('Create product failed:', error.code);

    return res.status(500).json({
      error: 'Unable to create product'
    });
  }
}

// PUT /api/products/:id
// Only the product owner can update it
async function updateProduct(req, res) {
  const productId = parseProductId(req.params.id);

  if (!productId) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  const validation = productSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Invalid product details'
    });
  }

  const {
    category_id,
    title,
    description,
    price,
    condition
  } = validation.data;

  try {
    const result = await pool.query(
      `UPDATE products
       SET category_id = $1,
           title = $2,
           description = $3,
           price = $4,
           condition = $5
       WHERE id = $6
         AND seller_id = $7
         AND status = 'available'
       RETURNING *`,
      [
        category_id,
        title,
        description,
        price,
        condition,
        productId,
        req.session.userId
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Product not found or unavailable'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      product: result.rows[0]
    });

  } catch (error) {
    if (
      error.code === '23503' ||
      error.code === '23514' ||
      error.code === '22003'
    ) {
      return res.status(400).json({
        error: 'Invalid product details'
      });
    }

    console.error('Update product failed:', error.code);

    return res.status(500).json({
      error: 'Unable to update product'
    });
  }
}

// DELETE /api/products/:id
// Only the product owner can remove it
async function deleteProduct(req, res) {
  const productId = parseProductId(req.params.id);

  if (!productId) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  try {
    // Soft delete: retain the database record,
    // but hide the listing from the marketplace.
    const result = await pool.query(
      `UPDATE products
       SET status = 'removed'
       WHERE id = $1
         AND seller_id = $2
         AND status = 'available'
       RETURNING id`,
      [productId, req.session.userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Product not found or unavailable'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product removed successfully'
    });

  } catch (error) {
    console.error('Delete product failed:', error.code);

    return res.status(500).json({
      error: 'Unable to remove product'
    });
  }
}

module.exports = {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct
};
