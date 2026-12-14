-- Student Marketplace
-- Migration 004: sample data for demos and marking
--
-- Adds 3 test accounts and 5 example listings so the
-- marketplace is not empty on a fresh install.
--
-- TEST DATA ONLY. All three accounts use the password:
--   TestPassword123!
--
--   admin@example.com       (admin)
--   test.user@example.com   (student)
--   other.user@example.com  (student)
--
-- Safe to run more than once:
-- - Users are skipped if the email already exists.
-- - Listings are skipped if that seller already has a
--   listing with the same title.
--
-- IDs are NOT hard-coded. PostgreSQL assigns them, so the
-- id counters stay correct and new listings added through
-- the website keep working.

BEGIN;

-- ============================================
-- TEST ACCOUNTS
-- ============================================

INSERT INTO users (name, email, password_hash, role)
VALUES
  ('Site Admin', 'admin@example.com',
   '$argon2id$v=19$m=65536,t=3,p=4$PK8QQVcDeAJWbOxQmESaeA$htj/l2xj5FUNMTIniSSEJzdAz3ND6eHEvBqJ/ZsdG1k',
   'admin'),

  ('Test User', 'test.user@example.com',
   '$argon2id$v=19$m=65536,t=3,p=4$PK8QQVcDeAJWbOxQmESaeA$htj/l2xj5FUNMTIniSSEJzdAz3ND6eHEvBqJ/ZsdG1k',
   'student'),

  ('Other Student', 'other.user@example.com',
   '$argon2id$v=19$m=65536,t=3,p=4$PK8QQVcDeAJWbOxQmESaeA$htj/l2xj5FUNMTIniSSEJzdAz3ND6eHEvBqJ/ZsdG1k',
   'student')
ON CONFLICT (email) DO NOTHING;

-- ============================================
-- EXAMPLE LISTINGS
-- Categories: 1 Textbooks, 2 Electronics,
--             3 Clothing, 4 Furniture
-- No photos: the site shows a category icon instead.
-- ============================================

INSERT INTO products
  (seller_id, category_id, title, description, price, condition)
SELECT u.id, s.category_id, s.title, s.description, s.price, s.condition
FROM (
  VALUES
    ('test.user@example.com', 1,
     'Software Engineering Textbook (10th Edition)',
     'Sommerville. Some highlighting in the first three chapters, otherwise clean.',
     25.00, 'Good'),

    ('test.user@example.com', 2,
     'Casio Scientific Calculator',
     'fx-991EX, works perfectly. Approved for most university exams.',
     12.50, 'Like new'),

    ('other.user@example.com', 4,
     'Wooden Study Desk',
     '120 x 60 cm desk with one drawer. Collection from campus halls only.',
     40.00, 'Used'),

    ('other.user@example.com', 4,
     'Adjustable Office Chair',
     'Height-adjustable swivel chair with lumbar support.',
     30.00, 'Good'),

    ('test.user@example.com', 3,
     'University Hoodie (Size M)',
     'Navy blue, worn a handful of times. Washed and ready to go.',
     15.00, 'Like new')
) AS s (seller_email, category_id, title, description, price, condition)
JOIN users u ON u.email = s.seller_email
WHERE NOT EXISTS (
  SELECT 1
  FROM products p
  WHERE p.seller_id = u.id
    AND p.title = s.title
);

COMMIT;
