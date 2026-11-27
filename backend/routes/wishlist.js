// Wishlist Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// WISHLIST VIEW - VULNERABLE: ID-based SQLi
async function wishlistViewVulnerable(req, res) {
  const { user_id } = req.query;

  if (!user_id) {
    return res.status(400).json({ error: 'User ID required' });
  }

  // VULNERABLE: User ID directly interpolated
  const sql = `SELECT w.product_id, w.created_at, p.name, p.price
               FROM wishlist w
               JOIN products p ON w.product_id = p.id
               WHERE w.user_id = ${user_id}
               ORDER BY w.created_at DESC`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, wishlist: rows });
  } catch (err) {
    console.error('[Wishlist] View error:', err.message);
    res.status(500).json({ error: 'Failed to load wishlist' });
  }
}

// WISHLIST ADD - VULNERABLE: ID-based SQLi
async function wishlistAddVulnerable(req, res) {
  const { user_id, product_id } = req.body || {};

  if (!user_id || !product_id) {
    return res.status(400).json({ error: 'User ID and product ID required' });
  }

  // VULNERABLE: Direct interpolation
  const sql = `INSERT INTO wishlist (user_id, product_id) VALUES (${user_id}, ${product_id})
               ON DUPLICATE KEY UPDATE created_at = NOW()`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Product added to wishlist' });
  } catch (err) {
    console.error('[Wishlist] Add error:', err.message);
    res.status(500).json({ error: 'Failed to add to wishlist' });
  }
}

module.exports = {
  wishlistViewVulnerable,
  wishlistAddVulnerable,
};