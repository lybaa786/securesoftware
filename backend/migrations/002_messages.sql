CREATE TABLE IF NOT EXISTS messages (
  id           BIGSERIAL PRIMARY KEY,
  listing_id   INTEGER REFERENCES products(id) ON DELETE SET NULL,
  sender_id    INTEGER NOT NULL REFERENCES users(id),
  recipient_id INTEGER NOT NULL REFERENCES users(id),
  body         VARCHAR(2000) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_messages_pair
  ON messages (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), created_at);
