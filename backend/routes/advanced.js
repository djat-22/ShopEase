// Advanced SQLi sinks for the ShopEase lab.
// These are intentionally vulnerable, lab-only routes that make the previously
// unreachable challenge categories executable. Every query is raw interpolation.

const db = require('../database/connection');

const QUERY_TIMEOUT_MS = 4000;

function ok(res, payload) {
  res.json({ success: true, ...payload });
}

function fail(res, err, message) {
  console.error(`[Advanced] ${message}:`, err.message);
  res.status(500).json({ error: message, dbError: err.message });
}

// INSERT-based SQLi: a stored search term is written raw into search_history.
async function searchSave(req, res) {
  const { query, user_id, session_id } = req.body || {};
  if (!query) return res.status(400).json({ error: 'Query required' });

  const sql = `INSERT INTO search_history (user_id, session_id, query, results_count)
               VALUES (${user_id || 'NULL'}, '${session_id || 'lab-session'}', '${query}', 0)`;
  try {
    const result = await db.rawQuery(sql);
    ok(res, { stored_id: result.insertId, query });
  } catch (err) {
    fail(res, err, 'Failed to store search');
  }
}

// TRUE second-order: read a stored search term, then reuse it in a second query.
async function searchSecondOrder(req, res) {
  const { term } = req.query || {};
  if (!term) return res.status(400).json({ error: 'Term required' });

  try {
    const stored = await db.rawQuery(
      `SELECT query FROM search_history WHERE query LIKE '%${term}%' LIMIT 1`
    );
    if (stored.length === 0) return res.status(404).json({ error: 'No stored search found' });

    const payload = stored[0].query;
    const rows = await db.rawQuery(
      `SELECT id, name, price FROM products WHERE name LIKE '%${payload}%' LIMIT 10`,
      QUERY_TIMEOUT_MS
    );
    ok(res, { stored: payload, rows, query: payload });
  } catch (err) {
    fail(res, err, 'Second-order search failed');
  }
}

// Second-order through a profile field written by PUT /api/users/profile.
async function profileSecondOrder(req, res) {
  const { user_id } = req.query || {};
  if (!user_id) return res.status(400).json({ error: 'User ID required' });

  try {
    const stored = await db.rawQuery(
      `SELECT first_name, last_name FROM users WHERE id = ${user_id}`
    );
    if (stored.length === 0) return res.status(404).json({ error: 'User not found' });

    const first = stored[0].first_name;
    const rows = await db.rawQuery(
      `SELECT id, email, first_name, last_name FROM users WHERE first_name = '${first}'`,
      QUERY_TIMEOUT_MS
    );
    ok(res, { stored: first, rows });
  } catch (err) {
    fail(res, err, 'Second-order profile lookup failed');
  }
}

// Second-order through a stored product review.
async function reviewSecondOrder(req, res) {
  const { review_id } = req.query || {};
  if (!review_id) return res.status(400).json({ error: 'Review ID required' });

  try {
    const stored = await db.rawQuery(
      `SELECT title, content FROM reviews WHERE id = ${review_id}`
    );
    if (stored.length === 0) return res.status(404).json({ error: 'Review not found' });

    const title = stored[0].title;
    const rows = await db.rawQuery(
      `SELECT id, name, price FROM products WHERE name LIKE '%${title}%' LIMIT 10`,
      QUERY_TIMEOUT_MS
    );
    ok(res, { stored: title, rows });
  } catch (err) {
    fail(res, err, 'Second-order review lookup failed');
  }
}

// Second-order through an administrative audit record.
async function adminSecondOrder(req, res) {
  const { log_id } = req.query || {};
  if (!log_id) return res.status(400).json({ error: 'Log ID required' });

  try {
    const stored = await db.rawQuery(
      `SELECT request_data FROM audit_logs WHERE id = ${log_id}`
    );
    if (stored.length === 0) return res.status(404).json({ error: 'Audit record not found' });

    const value = typeof stored[0].request_data === 'string'
      ? stored[0].request_data
      : JSON.stringify(stored[0].request_data);
    const rows = await db.rawQuery(
      `SELECT id, name, price FROM products WHERE name LIKE '%${value}%' LIMIT 5`,
      QUERY_TIMEOUT_MS
    );
    ok(res, { stored: value, rows });
  } catch (err) {
    fail(res, err, 'Second-order admin lookup failed');
  }
}

// INSERT-based SQLi through a saved address.
async function addressAdd(req, res) {
  const { user_id, address_line1, city, state, postal_code, country } = req.body || {};
  if (!user_id || !address_line1) {
    return res.status(400).json({ error: 'User ID and address_line1 required' });
  }

  const sql = `INSERT INTO addresses
               (user_id, type, first_name, last_name, address_line1, city, state, postal_code, country, is_default)
               VALUES (${user_id}, 'shipping', 'Lab', 'User', '${address_line1}', '${city || ''}', '${state || ''}', '${postal_code || ''}', '${country || 'US'}', FALSE)`;
  try {
    const result = await db.rawQuery(sql);
    ok(res, { address_id: result.insertId, address_line1 });
  } catch (err) {
    fail(res, err, 'Failed to save address');
  }
}

// Second-order through the stored address value.
async function addressLookup(req, res) {
  const { label } = req.query || {};
  if (!label) return res.status(400).json({ error: 'Label required' });

  try {
    const stored = await db.rawQuery(
      `SELECT address_line1 FROM addresses WHERE city = '${label}' LIMIT 1`
    );
    if (stored.length === 0) return res.status(404).json({ error: 'No address found' });

    const value = stored[0].address_line1;
    const rows = await db.rawQuery(
      `SELECT id, address_line1, city FROM addresses WHERE address_line1 = '${value}'`,
      QUERY_TIMEOUT_MS
    );
    ok(res, { stored: value, rows });
  } catch (err) {
    fail(res, err, 'Second-order address lookup failed');
  }
}

// GROUP BY identifier injection.
async function groupBy(req, res) {
  const { field } = req.query || {};
  if (!field) return res.status(400).json({ error: 'Field required' });

  const sql = `SELECT ${field} AS grouping_value, COUNT(*) AS total
               FROM products GROUP BY ${field} ORDER BY total DESC LIMIT 20`;
  try {
    const rows = await db.rawQuery(sql, QUERY_TIMEOUT_MS);
    ok(res, { rows, query: sql });
  } catch (err) {
    fail(res, err, 'Grouping failed');
  }
}

// DELETE-based SQLi using the lab cart.
async function cartRemove(req, res) {
  const { sessionId, product_id } = req.body || {};
  if (!sessionId || !product_id) {
    return res.status(400).json({ error: 'Session and product ID required' });
  }

  const sql = `DELETE FROM cart_items
               WHERE product_id = ${product_id}
               AND cart_id = (SELECT id FROM cart WHERE session_id = '${sessionId}' LIMIT 1)`;
  try {
    const result = await db.rawQuery(sql, QUERY_TIMEOUT_MS);
    ok(res, { removed: result.affectedRows || 0 });
  } catch (err) {
    fail(res, err, 'Failed to remove cart item');
  }
}

// DELETE-based SQLi using the lab wishlist.
async function wishlistRemove(req, res) {
  const { user_id, product_id } = req.body || {};
  if (!user_id || !product_id) {
    return res.status(400).json({ error: 'User ID and product ID required' });
  }

  const sql = `DELETE FROM wishlist WHERE user_id = ${user_id} AND product_id = ${product_id}`;
  try {
    const result = await db.rawQuery(sql, QUERY_TIMEOUT_MS);
    ok(res, { removed: result.affectedRows || 0 });
  } catch (err) {
    fail(res, err, 'Failed to remove wishlist item');
  }
}

module.exports = {
  searchSave,
  searchSecondOrder,
  profileSecondOrder,
  reviewSecondOrder,
  adminSecondOrder,
  addressAdd,
  addressLookup,
  groupBy,
  cartRemove,
  wishlistRemove
};
