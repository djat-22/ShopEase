-- Safe, idempotent lab migration for frontend integration verification.
-- Adds only synthetic test rows required by vulnerable cart/checkout/coupon flows.
-- Does not drop or reset existing schema/data. CH-040 is deactivated because
-- its secure-comparison endpoint was removed from the vulnerable-only app.

INSERT INTO cart (user_id, session_id)
SELECT 1, 'shopease-frontend'
WHERE NOT EXISTS (
  SELECT 1 FROM cart WHERE session_id = 'shopease-frontend'
);

INSERT INTO addresses (user_id, type, first_name, last_name, address_line1, city, state, postal_code, country, phone)
SELECT 1, 'shipping', 'Verify', 'Lab', '1 Test St', 'Testville', 'CA', '90001', 'USA', '+1-555-0100'
WHERE NOT EXISTS (
  SELECT 1 FROM addresses
  WHERE first_name = 'Verify' AND last_name = 'Lab' AND address_line1 = '1 Test St'
);

INSERT INTO coupons (code, name, description, type, value, minimum_amount, usage_limit, used_count, is_active)
SELECT 'WELCOME10', 'Welcome 10 Percent', 'Lab coupon for frontend integration checks', 'percentage', 10.00, 0, 100, 0, TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM coupons WHERE code = 'WELCOME10'
);

UPDATE challenges
SET is_active = FALSE
WHERE challenge_id = 'CH-040';
