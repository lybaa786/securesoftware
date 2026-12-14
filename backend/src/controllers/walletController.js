const pool = require('../config/db');
const {
  MAX_BALANCE_PENCE,
  penceToString,
  topUpSchema,
  purchaseSchema,
  parseId
} = require('../validators/walletValidator');

// ============================================
// HELPERS
// ============================================

// Every user gets a wallet the first time they
// use one. ON CONFLICT makes this safe to call
// repeatedly and from parallel requests.

async function ensureWallet(db, userId) {
  await db.query(
    `INSERT INTO wallets (user_id)
     VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
}

// ============================================
// GET /api/wallet - BALANCE AND HISTORY
// ============================================

// The user id ALWAYS comes from the session, never
// from the URL or body, so a student can only ever
// see their own wallet (no IDOR).

async function getWallet(req, res) {
  const userId = req.session.userId;

  try {
    await ensureWallet(pool, userId);

    const wallet = await pool.query(
      `SELECT balance, updated_at
       FROM wallets
       WHERE user_id = $1`,
      [userId]
    );

    const transactions = await pool.query(
      `SELECT t.id,
              t.type,
              t.amount,
              t.balance_after,
              t.product_id,
              t.product_title,
              u.name AS counterparty_name,
              t.created_at
       FROM wallet_transactions t
       LEFT JOIN users u ON u.id = t.counterparty_id
       WHERE t.user_id = $1
       ORDER BY t.created_at DESC, t.id DESC
       LIMIT 50`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      balance: wallet.rows[0].balance,
      updatedAt: wallet.rows[0].updated_at,
      transactions: transactions.rows
    });
  } catch (error) {
    console.error('Wallet load failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to load wallet' });
  }
}

// ============================================
// POST /api/wallet/top-up - DEMO TOP-UP
// ============================================

// Simulated top-up for the coursework: no card
// details are collected or stored. Limits:
// £1-£200 per top-up, £1,000 maximum balance.
//
// The cap check and the balance update happen in
// ONE UPDATE statement, so two parallel top-ups
// cannot both pass the check and exceed the cap.

async function topUp(req, res) {
  const validation = topUpSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: 'Top-up must be between £1.00 and £200.00'
    });
  }

  const amount = penceToString(validation.data.amount);
  const cap = penceToString(MAX_BALANCE_PENCE);
  const userId = req.session.userId;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await ensureWallet(client, userId);

    const updated = await client.query(
      `UPDATE wallets
       SET balance = balance + $1::numeric,
           updated_at = now()
       WHERE user_id = $2
         AND balance + $1::numeric <= $3::numeric
       RETURNING balance`,
      [amount, userId, cap]
    );

    if (updated.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Wallet balance cannot exceed £1,000.00'
      });
    }

    const balance = updated.rows[0].balance;

    await client.query(
      `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after)
       VALUES ($1, 'top_up', $2::numeric, $3::numeric)`,
      [userId, amount, balance]
    );

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: `£${amount} added to your wallet`,
      balance
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Wallet top-up failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to top up wallet' });
  } finally {
    client.release();
  }
}

// ============================================
// POST /api/wallet/purchase/:productId - BUY
// ============================================

// Buys an available listing with the wallet.
// Everything happens in ONE database transaction:
//   1. lock the product row (FOR UPDATE) so two
//      buyers cannot buy the same item at once
//   2. check: available, not your own listing,
//      price matches what the buyer was shown
//   3. lock both wallets in user-id order (avoids
//      deadlocks between opposite purchases)
//   4. debit buyer, credit seller, mark sold,
//      write one audit row for each side
// If any step fails, ROLLBACK undoes all of it.
//
// The price charged ALWAYS comes from the database,
// never from the request body.

async function purchase(req, res) {
  const productId = parseId(req.params.productId);

  if (!productId) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  const validation = purchaseSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({ error: 'Invalid purchase request' });
  }

  const buyerId = req.session.userId;
  const client = await pool.connect();

  // Small helper so every early exit rolls back.
  async function fail(status, error) {
    await client.query('ROLLBACK');
    return res.status(status).json({ error });
  }

  try {
    await client.query('BEGIN');

    const productResult = await client.query(
      `SELECT id,
              seller_id,
              title,
              price,
              (price * 100)::bigint AS price_pence,
              status
       FROM products
       WHERE id = $1
       FOR UPDATE`,
      [productId]
    );

    const product = productResult.rows[0];

    if (!product) {
      return await fail(404, 'Product not found');
    }

    if (product.status !== 'available') {
      return await fail(409, 'This item is no longer available');
    }

    if (product.seller_id === buyerId) {
      return await fail(400, 'You cannot buy your own listing');
    }

    if (Number(product.price_pence) !== validation.data.expectedPrice) {
      return await fail(
        409,
        'The price of this item has changed. Please refresh and try again.'
      );
    }

    await ensureWallet(client, buyerId);
    await ensureWallet(client, product.seller_id);

    const wallets = await client.query(
      `SELECT user_id,
              (balance * 100)::bigint AS balance_pence
       FROM wallets
       WHERE user_id = ANY($1::int[])
       ORDER BY user_id
       FOR UPDATE`,
      [[buyerId, product.seller_id]]
    );

    const buyerWallet = wallets.rows.find(
      wallet => wallet.user_id === buyerId
    );

    // Compare whole pence (calculated by PostgreSQL),
    // never floating point pounds.
    if (Number(buyerWallet.balance_pence) < Number(product.price_pence)) {
      return await fail(400, 'Insufficient wallet balance');
    }

    const buyerAfter = await client.query(
      `UPDATE wallets
       SET balance = balance - $1::numeric,
           updated_at = now()
       WHERE user_id = $2
       RETURNING balance`,
      [product.price, buyerId]
    );

    const sellerAfter = await client.query(
      `UPDATE wallets
       SET balance = balance + $1::numeric,
           updated_at = now()
       WHERE user_id = $2
       RETURNING balance`,
      [product.price, product.seller_id]
    );

    await client.query(
      `UPDATE products
       SET status = 'sold'
       WHERE id = $1`,
      [product.id]
    );

    await client.query(
      `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after,
          product_id, product_title, counterparty_id)
       VALUES
         ($1, 'purchase', $3::numeric, $4::numeric, $5, $6, $2),
         ($2, 'sale',     $3::numeric, $7::numeric, $5, $6, $1)`,
      [
        buyerId,
        product.seller_id,
        product.price,
        buyerAfter.rows[0].balance,
        product.id,
        product.title,
        sellerAfter.rows[0].balance
      ]
    );

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: `You bought "${product.title}" for £${product.price}`,
      balance: buyerAfter.rows[0].balance
    });
  } catch (error) {
    await client.query('ROLLBACK');

    // 23514 = CHECK constraint (balance >= 0).
    // Last line of defence if a race slipped past.
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Insufficient wallet balance' });
    }

    console.error('Wallet purchase failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to complete purchase' });
  } finally {
    client.release();
  }
}

module.exports = { getWallet, topUp, purchase };