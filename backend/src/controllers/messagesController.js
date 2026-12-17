const { z } = require('zod');
const pool = require('../config/db');

// ============================================
// MESSAGE VALIDATION
// ============================================

// listingId is optional so a conversation can
// be started from the inbox without a listing.
// When provided, it must belong to the recipient.

const messageSchema = z.strictObject({
  recipientId: z.coerce.number().int().positive(),
  listingId:   z.coerce.number().int().positive().optional(),
  body:        z.string().trim().min(1).max(2000)
});

// ============================================
// GET /api/messages/threads - INBOX LIST
// ============================================

// One row per conversation partner, with the
// latest message and a count of unread messages
// they have sent to the logged-in user.

async function getThreads(req, res) {
  try {
    const result = await pool.query(
      `SELECT partner_id, name, body AS last_message,
              created_at, unread
       FROM (
         SELECT DISTINCT ON (partner.id)
                partner.id AS partner_id,
                partner.name,
                m.body,
                m.created_at,
                (SELECT COUNT(*) FROM messages u
                 WHERE u.read_at IS NULL
                   AND u.sender_id = partner.id
                   AND u.recipient_id = $1) AS unread
         FROM messages m
         JOIN users partner
           ON partner.id = CASE WHEN m.sender_id = $1
                                THEN m.recipient_id
                                ELSE m.sender_id END
         WHERE m.sender_id = $1 OR m.recipient_id = $1
         ORDER BY partner.id, m.created_at DESC
       ) threads
       ORDER BY created_at DESC`,
      [req.session.userId]
    );

    return res.status(200).json({
      success: true,
      threads: result.rows
    });
  } catch (error) {
    console.error('Threads failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to load messages' });
  }
}

// ============================================
// GET /api/messages/:userId - ONE CONVERSATION
// ============================================

// Returns only messages exchanged between the
// logged-in user and the requested partner.
// Incoming messages are marked as read.

async function getConversation(req, res) {
  const other = Number(req.params.userId);
  if (!Number.isSafeInteger(other) || other <= 0) {
    return res.status(400).json({ error: 'Invalid user' });
  }
  if (other === req.session.userId) {
    return res.status(400).json({ error: 'Cannot message yourself' });
  }

  try {
    const result = await pool.query(
      `SELECT u.id, listing_id, sender_id, recipient_id,
              body, created_at
       FROM messages
       WHERE (sender_id = $1 AND recipient_id = $2)
          OR (sender_id = $2 AND recipient_id = $1)
       ORDER BY created_at ASC
       LIMIT 200`,
      [req.session.userId, other]
    );

    // Mark their messages to me as read
    await pool.query(
      `UPDATE messages SET read_at = now()
       WHERE recipient_id = $1
         AND sender_id = $2
         AND read_at IS NULL`,
      [req.session.userId, other]
    );

    return res.status(200).json({
      success: true,
      messages: result.rows
    });
  } catch (error) {
    console.error('Conversation failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to load conversation' });
  }
}

// ============================================
// POST /api/messages - SEND A MESSAGE
// ============================================

// Sender always comes from the session, never
// the request body. If a listing id is supplied,
// the recipient must be that listing's seller.

async function sendMessage(req, res) {
  const validation = messageSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ error: 'Invalid message' });
  }

  const { recipientId, listingId, body } = validation.data;

  if (recipientId === req.session.userId) {
    return res.status(400).json({ error: 'Cannot message yourself' });
  }

  try {
    if (listingId !== undefined) {
      const seller = await pool.query(
        `SELECT id FROM users u
         JOIN products p ON p.seller_id = u.id
         WHERE u.id = $1 AND p.id = $2`,
        [recipientId, listingId]
      );
      if (!seller.rows[0]) {
        return res.status(400).json({ error: 'Invalid recipient' });
      }
    }

    const result = await pool.query(
      `INSERT INTO messages (listing_id, sender_id, recipient_id, body)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [listingId ?? null, req.session.userId, recipientId, body]
    );

    return res.status(201).json({
      success: true,
      message: result.rows[0]
    });
  } catch (error) {
    console.error('Send failed:', error.code || error.message);
    return res.status(500).json({ error: 'Unable to send message' });
  }
}

module.exports = { getThreads, getConversation, sendMessage };
