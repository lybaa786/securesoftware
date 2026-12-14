-- Student Marketplace
-- Migration 005: student wallet
--
-- Each student has one wallet holding a demo balance in GBP.
-- The wallet is a simulated payment method for the coursework:
-- top-ups do NOT take real card details or real money.
--
-- Security design:
-- - Balances use NUMERIC(10,2), never floating point, so pennies
--   are exact.
-- - CHECK (balance >= 0) means the database itself refuses to
--   let a wallet go negative, even if application code has a bug
--   or two purchases race each other.
-- - Every balance change writes an append-only row to
--   wallet_transactions, giving an audit trail per user.
-- - Users are never hard-deleted (accounts are anonymised), so
--   user foreign keys are safe. Products can be deleted, so the
--   product link is SET NULL and the title is kept as a snapshot.
--
-- Safe to run more than once.

BEGIN;

-- ============================================
-- WALLETS (one per user)
-- ============================================

CREATE TABLE IF NOT EXISTS wallets (
  user_id    INTEGER       PRIMARY KEY REFERENCES users(id),
  balance    NUMERIC(10,2) NOT NULL DEFAULT 0
             CHECK (balance >= 0),
  updated_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ============================================
-- WALLET TRANSACTIONS (audit trail)
-- amount is always positive; type gives direction:
--   top_up   -> money in  (demo top-up)
--   sale     -> money in  (someone bought your listing)
--   purchase -> money out (you bought a listing)
-- ============================================

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id              BIGSERIAL     PRIMARY KEY,
  user_id         INTEGER       NOT NULL REFERENCES users(id),
  type            VARCHAR(20)   NOT NULL
                  CHECK (type IN ('top_up', 'purchase', 'sale')),
  amount          NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  balance_after   NUMERIC(10,2) NOT NULL CHECK (balance_after >= 0),
  product_id      INTEGER       REFERENCES products(id) ON DELETE SET NULL,
  product_title   VARCHAR(150),
  counterparty_id INTEGER       REFERENCES users(id),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user
  ON wallet_transactions (user_id, created_at DESC);

COMMIT;