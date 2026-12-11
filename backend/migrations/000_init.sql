-- Student Marketplace
-- Migration 000: base schema
-- Run FIRST, before 001 and 002.
-- Safe to re-run (IF NOT EXISTS everywhere).

BEGIN;

-- ============================================
-- CATEGORIES
-- IDs must match the frontend categoryNames map:
-- 1 Textbooks, 2 Electronics, 3 Clothing,
-- 4 Furniture, 5 Other
-- ============================================

CREATE TABLE IF NOT EXISTS categories (
  id   SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
);

INSERT INTO categories (id, name)
VALUES (1, 'Textbooks'),
       (2, 'Electronics'),
       (3, 'Clothing'),
       (4, 'Furniture'),
       (5, 'Other')
ON CONFLICT (id) DO NOTHING;

SELECT setval('categories_id_seq',
       (SELECT COALESCE(MAX(id), 1) FROM categories));

-- ============================================
-- USERS
-- ============================================

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'student'
                CHECK (role IN ('student', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ============================================
-- PRODUCTS
-- ============================================

CREATE TABLE IF NOT EXISTS products (
  id             SERIAL PRIMARY KEY,
  seller_id      INTEGER      NOT NULL REFERENCES users(id),
  category_id    INTEGER      NOT NULL REFERENCES categories(id),
  title          VARCHAR(150) NOT NULL,
  description    VARCHAR(2000) NOT NULL,
  price          NUMERIC(10,2) NOT NULL CHECK (price > 0),
  condition      VARCHAR(20)  NOT NULL
                 CHECK (condition IN ('New', 'Like new', 'Good', 'Used')),
  status         VARCHAR(20)  NOT NULL DEFAULT 'available'
                 CHECK (status IN ('available', 'removed', 'sold')),
  image_filename VARCHAR(100),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_status
  ON products (status);

CREATE INDEX IF NOT EXISTS idx_products_seller
  ON products (seller_id);

-- ============================================
-- SESSION STORE (connect-pg-simple)
-- The backend sets createTableIfMissing: false,
-- so this table must exist before first login.
-- ============================================

CREATE TABLE IF NOT EXISTS "session" (
  "sid"    varchar      NOT NULL,
  "sess"   json         NOT NULL,
  "expire" timestamp(6) NOT NULL
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'session_pkey'
  ) THEN
    ALTER TABLE "session"
      ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid");
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "IDX_session_expire"
  ON "session" ("expire");

COMMIT;
