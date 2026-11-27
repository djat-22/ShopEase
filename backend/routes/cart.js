// Cart Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// CART VIEW - VULNERABLE: Numeric SQLi
async function cartViewVulnerable(req, res) {
  const { sessionId } = req.query;

  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID required' });
  }

  // VULNERABLE: Session ID directly interpolated
  const sql = `SELECT ci.product_id, ci.quantity, ci.price_at_time, ci.cart_id
               FROM cart_items ci
               JOIN cart c ON ci.cart_id = c.id
               WHERE c.session_id = '${sessionId}'`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, cart: rows });
  } catch (err) {
    console.error('[Cart] View error:', err.message);
    res.status(500).json({ error: 'Failed to load cart' });
  }
}

// CART QUANTITY - VULNERABLE: Numeric SQLi
async function cartQuantityVulnerable(req, res) {
  const { sessionId, product_id, quantity } = req.body || {};

  if (!sessionId || !product_id || !quantity) {
    return res.status(400).json({ error: 'Session ID, product ID, and quantity required' });
  }

  // VULNERABLE: Numeric values directly interpolated
  // Attackers can manipulate quantity parameter
  const sql = `UPDATE cart_items ci
               JOIN cart c ON ci.cart_id = c.id
               SET ci.quantity = ${quantity}
               WHERE c.session_id = '${sessionId}' AND ci.product_id = ${product_id}`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Cart updated' });
  } catch (err) {
    console.error('[Cart] Quantity error:', err.message);
    res.status(500).json({ error: 'Failed to update cart' });
  }
}

// CART ADD - VULNERABLE: Numeric SQLi
async function cartAddVulnerable(req, res) {
  const { sessionId, product_id, quantity = 1 } = req.body || {};

  if (!sessionId || !product_id) {
    return res.status(400).json({ error: 'Session ID and product ID required' });
  }

  // VULNERABLE: Direct interpolation of all values
  // Check if item exists and update, or insert new
  const sql = `INSERT INTO cart_items (cart_id, product_id, quantity, price_at_time)
               VALUES ((SELECT id FROM cart WHERE session_id = '${sessionId}' LIMIT 1),
                       ${product_id},
                       ${quantity},
                       (SELECT price FROM products WHERE id = ${product_id}))
               ON DUPLICATE KEY UPDATE quantity = quantity + ${quantity}`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Item added to cart' });
  } catch (err) {
    console.error('[Cart] Add error:', err.message);
    res.status(500).json({ error: 'Failed to add item' });
  }
}

module.exports = {
  cartViewVulnerable,
  cartQuantityVulnerable,
  cartAddVulnerable,
};