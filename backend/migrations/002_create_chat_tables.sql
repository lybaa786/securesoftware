
-- Student Marketplace
-- Migration 002: Buyer-seller chat

CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    seller_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT conversations_different_users
        CHECK (buyer_id <> seller_id),

    CONSTRAINT conversations_unique
        UNIQUE (product_id, buyer_id, seller_id)
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id INTEGER NOT NULL
        REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id),
    message_text VARCHAR(2000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT messages_not_empty
        CHECK (LENGTH(TRIM(message_text)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation
    ON messages(conversation_id, created_at, id);

CREATE INDEX IF NOT EXISTS idx_conversations_buyer
    ON conversations(buyer_id);

CREATE INDEX IF NOT EXISTS idx_conversations_seller
    ON conversations(seller_id);

-- Allow the restricted application account to use chat.

GRANT SELECT, INSERT
ON conversations, messages
TO marketplace_app;

GRANT USAGE, SELECT
ON ALL SEQUENCES IN SCHEMA public
TO marketplace_app;