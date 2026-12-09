
-- Student Marketplace
-- Migration 001: Add product image support
--
-- Run once against the student_marketplace database.
-- Existing product records are preserved.

ALTER TABLE products
ADD COLUMN IF NOT EXISTS image_filename VARCHAR(100);