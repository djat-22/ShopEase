-- ShopEase Database Reset Script
-- Use this to completely reset the lab database

USE shopease_lab;

-- =============================================
-- RESET CHALLENGE PROGRESS
-- =============================================
TRUNCATE TABLE challenge_progress;
ALTER TABLE challenge_progress AUTO_INCREMENT = 1;

-- =============================================
-- RESET SEARCH HISTORY
-- =============================================
TRUNCATE TABLE search_history;
ALTER TABLE search_history AUTO_INCREMENT = 1;

-- =============================================
-- RESET REVIEWS
-- =============================================
TRUNCATE TABLE reviews;
ALTER TABLE reviews AUTO_INCREMENT = 1;

-- =============================================
-- RESET WISHLIST
-- =============================================
TRUNCATE TABLE wishlist;
ALTER TABLE wishlist AUTO_INCREMENT = 1;

-- =============================================
-- RESET CART ITEMS AND CART
-- =============================================
TRUNCATE TABLE cart_items;
TRUNCATE TABLE cart;
ALTER TABLE cart AUTO_INCREMENT = 1;

-- =============================================
-- RESET ORDERS AND ORDER ITEMS
-- =============================================
TRUNCATE TABLE order_items;
TRUNCATE TABLE orders;
ALTER TABLE orders AUTO_INCREMENT = 1;

-- =============================================
-- RESET PAYMENTS
-- =============================================
TRUNCATE TABLE payments;
ALTER TABLE payments AUTO_INCREMENT = 1;

-- =============================================
-- RESET SESSIONS
-- =============================================
TRUNCATE TABLE sessions;

-- =============================================
-- RESET AUDIT LOGS
-- =============================================
TRUNCATE TABLE audit_logs;
ALTER TABLE audit_logs AUTO_INCREMENT = 1;

-- =============================================
-- RESET USERS (keep admin user)
-- =============================================
DELETE FROM users WHERE id > 1;
ALTER TABLE users AUTO_INCREMENT = 2;

-- Re-seed with fresh data (run seed.sql after this)
-- SOURCE seed.sql;