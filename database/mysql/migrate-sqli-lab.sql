-- ShopEase SQLi Lab - comprehensive challenge migration
-- Idempotent, additive-only. No tables are dropped and no existing rows are
-- deleted. Run against the disposable shopease_lab database.

-- Expert difficulty is required by the updated challenge catalog.
ALTER TABLE challenges
  MODIFY difficulty ENUM('beginner', 'intermediate', 'advanced', 'expert') NOT NULL;

-- Local callback ledger for the OOB simulation challenge. Nothing leaves the lab.
CREATE TABLE IF NOT EXISTS oob_callbacks (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  marker VARCHAR(255) NOT NULL,
  data TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_marker (marker)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Repoint previously unreachable challenges at working vulnerable handlers.
UPDATE challenges
   SET vulnerable_endpoint = '/api/rest/filter', vulnerable_parameter = 'filters',
       http_method = 'GET', is_active = TRUE
 WHERE challenge_id IN ('CH-027', 'CH-037');

UPDATE challenges
   SET vulnerable_endpoint = '/api/search/second-order', vulnerable_parameter = 'term',
       http_method = 'GET', is_active = TRUE
 WHERE challenge_id = 'CH-033';

UPDATE challenges
   SET vulnerable_endpoint = '/api/search/oob', vulnerable_parameter = 'q',
       is_active = TRUE
 WHERE challenge_id = 'CH-039';

-- Retire the removed secure-comparison challenge and replace it with a
-- real MySQL string/comment-context vulnerability.
UPDATE challenges
   SET title = 'MySQL Comment Syntax & String Context',
       description = 'Break out of a quoted product ID and comment out the remaining SQL.',
       difficulty = 'intermediate',
       category = 'database-specific',
       vulnerable_endpoint = '/api/products/details',
       vulnerable_parameter = 'id',
       http_method = 'GET',
       expected_payload = "1' OR 1=1-- ",
       hint = 'Try a single quote, a true condition, and the MySQL -- comment.',
       explanation = 'The product ID is concatenated inside quotes without escaping.',
       points = 15,
       flag = 'flag{mysqlcomment040}',
       is_active = TRUE
 WHERE challenge_id = 'CH-040';

-- Additional challenges covering the remaining requested categories.
INSERT INTO challenges
  (challenge_id, title, description, difficulty, category, vulnerable_endpoint,
   vulnerable_parameter, http_method, expected_payload, hint, explanation, points, flag, is_active)
VALUES
  ('CH-041', 'Password-Based SQL Injection',
   'Inject through the current-password lookup used by the change-password flow.',
   'intermediate', 'authentication', '/api/auth/change-password', 'email', 'POST',
   "' OR 1=1-- ", 'The email lookup is concatenated before bcrypt verification.',
   'Email is interpolated into the SELECT that fetches the password hash.', 15,
   'flag{password041}', TRUE),

  ('CH-042', 'UNION Column Enumeration',
   'Use ORDER BY / UNION to determine the number and type of returned columns.',
   'intermediate', 'union', '/api/products/search', 'q', 'GET',
   "x' UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,12-- ", 'Increment the column count until the query stops erroring.',
   'The LIKE clause is raw SQL, allowing UNION column probing of 12 columns.', 15,
   'flag{unioncolumns042}', TRUE),

  ('CH-043', 'UNION NULL Column Detection',
   'Detect the correct column count with NULL-padded UNION rows.',
   'intermediate', 'union', '/api/products/search', 'q', 'GET',
   "x' UNION SELECT NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL-- ",
   'NULL is accepted for every column type; keep adding columns.',
   'The LIKE clause can be terminated and replaced with a UNION SELECT.', 15,
   'flag{unionnull043}', TRUE),

  ('CH-044', 'UNION Cross-Table Extraction',
   'Extract values from users through the admin product search UNION sink.',
   'advanced', 'union', '/api/admin/products', 'q', 'GET',
   "x' UNION SELECT 'data',email,first_name,role FROM users-- ",
   'The admin product query keeps the same column count as product rows.',
   'Unsanitized admin search permits a UNION against other tables.', 20,
   'flag{uniontable044}', TRUE),

  ('CH-045', 'Second-Order Saved Address',
   'Store a payload in an address, then trigger it from a later lookup.',
   'advanced', 'second-order', '/api/addresses/lookup', 'label', 'GET',
   "LabCity' UNION SELECT 1,DATABASE(),3-- ",
   'POST /api/addresses stores the value; GET /api/addresses/lookup reads it back.',
   'The stored address_line1 is interpolated into a second query.', 20,
   'flag{secondaddress045}', TRUE),

  ('CH-046', 'Second-Order Product Review',
   'Store a review title and have it execute when the second-order view is opened.',
   'advanced', 'second-order', '/api/products/reviews/second-order', 'review_id', 'GET',
   "x' UNION SELECT 1,DATABASE(),3-- ",
   'Create a review first via POST /api/products/reviews.',
   'The stored review title is reused unsafely in a product lookup.', 20,
   'flag{secondreview046}', TRUE),

  ('CH-047', 'Second-Order Admin Audit',
   'Store request_data in an audit log and replay it through the admin lookup.',
   'expert', 'second-order', '/api/admin/second-order', 'log_id', 'GET',
   "x' UNION SELECT 1,DATABASE(),3-- ",
   'Use the lab runner to create the audit fixture, then replay by log ID.',
   'Stored audit data is concatenated into a subsequent admin query.', 25,
   'flag{secondadmin047}', TRUE),

  ('CH-048', 'Role-Based Query SQLi',
   'Manipulate the admin user search to bypass role filtering.',
   'advanced', 'authentication', '/api/admin/users', 'search', 'GET',
   "' OR role='admin'-- ", 'The search string sits inside a quoted LIKE clause.',
   'Role-oriented admin queries concatenate the search term.', 20,
   'flag{role048}', TRUE),

  ('CH-049', 'GROUP BY Injection',
   'Inject an expression through the GROUP BY identifier.',
   'advanced', 'advanced', '/api/products/group', 'field', 'GET',
   "category_id, (SELECT DATABASE())-- ", 'The field name is used twice: SELECT and GROUP BY.',
   'Identifiers cannot be parameterized and are inserted verbatim.', 20,
   'flag{groupby049}', TRUE),

  ('CH-050', 'DELETE-Based SQL Injection',
   'Turn a cart removal into a destructive DELETE with an always-true condition.',
   'expert', 'advanced', '/api/cart/remove', 'product_id', 'POST',
   "1 OR 1=1-- ", 'The product ID is numeric context but is concatenated.',
   'A raw DELETE statement uses the request body directly.', 25,
   'flag{delete050}', TRUE)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  description = VALUES(description),
  difficulty = VALUES(difficulty),
  category = VALUES(category),
  vulnerable_endpoint = VALUES(vulnerable_endpoint),
  vulnerable_parameter = VALUES(vulnerable_parameter),
  http_method = VALUES(http_method),
  expected_payload = VALUES(expected_payload),
  hint = VALUES(hint),
  explanation = VALUES(explanation),
  points = VALUES(points),
  flag = VALUES(flag),
  is_active = TRUE;

-- Disposable fixtures for the second-order and OOB challenges.
INSERT INTO search_history (user_id, session_id, query, results_count)
SELECT 1, 'lab-session', 'LabSearch', 0
WHERE NOT EXISTS (SELECT 1 FROM search_history WHERE session_id = 'lab-session' AND query = 'LabSearch');

INSERT INTO addresses
  (user_id, type, first_name, last_name, address_line1, city, state, postal_code, country, is_default)
SELECT 1, 'shipping', 'Lab', 'User', 'LabAddress', 'LabCity', 'CA', '00000', 'US', FALSE
WHERE NOT EXISTS (SELECT 1 FROM addresses WHERE city = 'LabCity' AND address_line1 = 'LabAddress');

INSERT INTO audit_logs (user_id, action, resource_type, request_data, response_status)
SELECT NULL, 'second_order_lab', 'product', JSON_OBJECT('marker', 'LabAudit'), 200
WHERE NOT EXISTS (SELECT 1 FROM audit_logs WHERE action = 'second_order_lab');
