
const { z } = require('zod');
const pool = require('../config/db');

const {
  saveProductImage,
  deleteProductImage
} = require('../services/imageStorage');

// ============================================
// PRODUCT VALIDATION
// ============================================

// Multipart form values arrive as strings.
// Convert category_id and price into numbers
// while preserving the backend validation rules.

const productSchema = z.strictObject({
  category_id: z.coerce.number()
    .int()
    .positive(),

  title: z.string()
    .trim()
    .min(3)
    .max(150),

  description: z.string()
    .trim()
    .min(1)
    .max(2000),

  price: z.coerce.number()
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

// ============================================
// VALIDATE PRODUCT IDS
// ============================================

function parseProductId(value) {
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
// GET ALL AVAILABLE PRODUCTS
// ============================================

// GET /api/products
// Public endpoint.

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
         image_filename,
         created_at,
         COALESCE((
           SELECT ROUND(AVG(rating)::numeric, 1)
           FROM product_reviews
           WHERE product_id = products.id
         ), 0) AS average_rating,
         (
           SELECT COUNT(*)::int
           FROM product_reviews
           WHERE product_id = products.id
         ) AS review_count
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
    console.error(
      'Fetch products failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to load products'
    });
  }
}

// ============================================
// CREATE PRODUCT WITH OPTIONAL IMAGE
// ============================================

// POST /api/products
//
// Accepts:
// - application/json (existing requests)
// - multipart/form-data (product with image)
//
// Login and CSRF protection are handled by
// productRoutes.js before this controller runs.

async function createProduct(req, res) {
  const validation = productSchema.safeParse(
    req.body
  );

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

  // Never accept seller_id from the browser.
  // Use the authenticated session.
  const sellerId = req.session.userId;

  let imageFilename = null;

  try {
    // Process and save the uploaded image.
    // Image validation and re-encoding are
    // performed inside imageStorage.js.

    if (req.file) {
      try {
        imageFilename = await saveProductImage(
          req.file
        );
      } catch (imageError) {
        return res.status(400).json({
          error: imageError.message ===
            'No image was provided'
            ? 'Invalid product image'
            : 'Image rejected. Please upload a valid JPG or PNG under 2 MB.'
        });
      }
    }

    // Save product details and the image
    // filename in PostgreSQL.

    const result = await pool.query(
      `INSERT INTO products (
         seller_id,
         category_id,
         title,
         description,
         price,
         condition,
         image_filename
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        sellerId,
        category_id,
        title,
        description,
        price,
        condition,
        imageFilename
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product: result.rows[0]
    });

  } catch (error) {
    // If the database operation fails after
    // saving an image, remove the unused file.

    if (imageFilename) {
      try {
        await deleteProductImage(
          imageFilename
        );
      } catch (cleanupError) {
        console.error(
          'Image cleanup failed:',
          cleanupError.code ||
          cleanupError.message
        );
      }
    }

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

    console.error(
      'Create product failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to create product'
    });
  }
}

// ============================================
// UPDATE OWN PRODUCT
// ============================================

// PUT /api/products/:id
//
// Existing ownership restrictions are kept.
// Image replacement will be added separately.

async function updateProduct(req, res) {
  const productId = parseProductId(
    req.params.id
  );

  if (!productId) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  const validation = productSchema.safeParse(
    req.body
  );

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

    console.error(
      'Update product failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to update product'
    });
  }
}

// ============================================
// DELETE OWN PRODUCT
// ============================================

// DELETE /api/products/:id
//
// Soft delete retains the database record.
// This also preserves image references until
// a separate cleanup process is implemented.

async function deleteProduct(req, res) {
  const productId = parseProductId(
    req.params.id
  );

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
         AND seller_id = $2
         AND status = 'available'
       RETURNING id`,
      [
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
      message: 'Product removed successfully'
    });

  } catch (error) {
    console.error(
      'Delete product failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to remove product'
    });
  }
}

// ============================================
// MARK PRODUCT AS SOLD
// ============================================

// PATCH /api/products/:id/sold
//
// Sets status = 'sold'. Sold items disappear from the
// marketplace automatically, because getProducts only
// returns status = 'available'.
//
// Login and CSRF are checked in productRoutes.js
// before this function runs.

async function markProductSold(req, res) {
  // Reject anything that is not a positive whole number
  // before it reaches the database.
  const productId = parseProductId(
    req.params.id
  );

  if (!productId) {
    return res.status(400).json({
      error: 'Invalid product ID'
    });
  }

  try {
    // Only available listings can be marked as sold.
    const result = await pool.query(
      `UPDATE products
       SET status = 'sold'
       WHERE id = $1
         AND status = 'available'
       RETURNING id`,
      [productId]
    );

    // 0 rows changed = product does not exist,
    // or it is already sold/removed.
    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Product not found or unavailable'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product marked as sold'
    });

  } catch (error) {
    console.error(
      'Mark as sold failed:',
      error.code || error.message
    );

    return res.status(500).json({
      error: 'Unable to mark product as sold'
    });
  }
}

module.exports = {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  markProductSold
};