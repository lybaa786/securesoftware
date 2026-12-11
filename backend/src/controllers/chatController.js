
const pool = require('../config/db');

// Convert URL/body IDs into safe positive integers.
function parseId(value) {
  const text = String(value ?? '');

  if (!/^[1-9]\d*$/.test(text)) {
    return null;
  }

  const id = Number(text);

  return Number.isSafeInteger(id) ? id : null;
}

// Check whether the current user belongs to a conversation.
async function findConversation(conversationId, userId) {
  const result = await pool.query(
    `
    SELECT id, product_id, buyer_id, seller_id, created_at
    FROM conversations
    WHERE id = $1
      AND (buyer_id = $2 OR seller_id = $2)
    `,
    [conversationId, userId]
  );

  return result.rows[0] || null;
}

// ============================================
// GET /api/chat/conversations
// List the logged-in student's conversations.
// ============================================

async function getConversations(req, res) {
  try {
    const userId = req.session.userId;

    const result = await pool.query(
      `
      SELECT
        c.id,
        c.product_id,
        p.title AS product_title,
        c.buyer_id,
        c.seller_id,
        c.created_at
      FROM conversations c
      JOIN products p ON p.id = c.product_id
      WHERE c.buyer_id = $1 OR c.seller_id = $1
      ORDER BY c.created_at DESC, c.id DESC
      LIMIT 100
      `,
      [userId]
    );

    return res.json({
      success: true,
      conversations: result.rows
    });
  } catch (error) {
    console.error('Get conversations error:', error.code);
    return res.status(500).json({
      error: 'Unable to load conversations'
    });
  }
}

// ============================================
// POST /api/chat/conversations
// Start a conversation about a product.
// ============================================

async function createConversation(req, res) {
  try {
    const userId = req.session.userId;
    const productId = parseId(req.body?.productId);

    if (!productId) {
      return res.status(400).json({
        error: 'Valid product ID required'
      });
    }

    // The seller is always taken from the database,
    // never from information supplied by the browser.
    const productResult = await pool.query(
      `
      SELECT id, seller_id
      FROM products
      WHERE id = $1 AND status = 'available'
      `,
      [productId]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Product not found'
      });
    }

    const sellerId = productResult.rows[0].seller_id;

    if (Number(sellerId) === Number(userId)) {
      return res.status(400).json({
        error: 'You cannot message yourself about your own product'
      });
    }

    // Reuse an existing conversation if one exists.
    // No UPDATE permission is needed.
    const insertResult = await pool.query(
      `
      INSERT INTO conversations
        (product_id, buyer_id, seller_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (product_id, buyer_id, seller_id)
      DO NOTHING
      RETURNING id
      `,
      [productId, userId, sellerId]
    );

    let conversationId = insertResult.rows[0]?.id;

    if (!conversationId) {
      const existingResult = await pool.query(
        `
        SELECT id
        FROM conversations
        WHERE product_id = $1
          AND buyer_id = $2
          AND seller_id = $3
        `,
        [productId, userId, sellerId]
      );

      conversationId = existingResult.rows[0]?.id;
    }

    if (!conversationId) {
      return res.status(500).json({
        error: 'Unable to create conversation'
      });
    }

    return res.status(200).json({
      success: true,
      conversationId
    });
  } catch (error) {
    console.error('Create conversation error:', error.code);
    return res.status(500).json({
      error: 'Unable to create conversation'
    });
  }
}

// ============================================
// GET /api/chat/conversations/:id/messages
// Only participants can read messages.
// ============================================

async function getMessages(req, res) {
  try {
    const userId = req.session.userId;
    const conversationId = parseId(req.params.id);

    if (!conversationId) {
      return res.status(400).json({
        error: 'Invalid conversation ID'
      });
    }

    const conversation = await findConversation(
      conversationId,
      userId
    );

    if (!conversation) {
      return res.status(404).json({
        error: 'Conversation not found'
      });
    }

    const result = await pool.query(
      `
      SELECT
        id,
        conversation_id,
        sender_id,
        message_text,
        created_at
      FROM messages
      WHERE conversation_id = $1
      ORDER BY created_at DESC, id DESC
      LIMIT 100
      `,
      [conversationId]
    );

    return res.json({
      success: true,
      conversation,
      messages: result.rows.reverse()
    });
  } catch (error) {
    console.error('Get messages error:', error.code);
    return res.status(500).json({
      error: 'Unable to load messages'
    });
  }
}

// ============================================
// POST /api/chat/conversations/:id/messages
// Only participants can send messages.
// ============================================

async function sendMessage(req, res) {
  try {
    const userId = req.session.userId;
    const conversationId = parseId(req.params.id);
    const messageText = req.body?.message;

    if (!conversationId) {
      return res.status(400).json({
        error: 'Invalid conversation ID'
      });
    }

    if (
      typeof messageText !== 'string' ||
      messageText.trim().length === 0 ||
      messageText.trim().length > 2000
    ) {
      return res.status(400).json({
        error: 'Message must contain 1 to 2000 characters'
      });
    }

    const conversation = await findConversation(
      conversationId,
      userId
    );

    if (!conversation) {
      return res.status(404).json({
        error: 'Conversation not found'
      });
    }

    const result = await pool.query(
      `
      INSERT INTO messages
        (conversation_id, sender_id, message_text)
      VALUES ($1, $2, $3)
      RETURNING
        id,
        conversation_id,
        sender_id,
        message_text,
        created_at
      `,
      [conversationId, userId, messageText.trim()]
    );

    return res.status(201).json({
      success: true,
      message: result.rows[0]
    });
  } catch (error) {
    console.error('Send message error:', error.code);
    return res.status(500).json({
      error: 'Unable to send message'
    });
  }
}

module.exports = {
  getConversations,
  createConversation,
  getMessages,
  sendMessage
};