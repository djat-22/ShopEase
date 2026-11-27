// Reviews Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// REVIEWS VIEW - VULNERABLE: Stored SQLi
async function reviewsViewVulnerable(req, res) {
  const { product_id } = req.query;

  if (!product_id) {
    return res.status(400).json({ error: 'Product ID required' });
  }

  // VULNERABLE: Product ID directly interpolated
  // Reviews may contain stored SQLi payloads
  const sql = `SELECT r.id, r.rating, r.title, r.content, r.created_at, u.first_name, u.last_name
               FROM reviews r
               JOIN users u ON r.user_id = u.id
               WHERE r.product_id = ${product_id} AND r.is_approved = TRUE
               ORDER BY r.created_at DESC`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, reviews: rows });
  } catch (err) {
    console.error('[Reviews] View error:', err.message);
    res.status(500).json({ error: 'Failed to load reviews' });
  }
}

// REVIEWS ADD - VULNERABLE: Stored/Second-order SQLi
async function reviewsAddVulnerable(req, res) {
  const { user_id, product_id, rating, title, content } = req.body || {};

  if (!user_id || !product_id || !rating || !title || !content) {
    return res.status(400).json({ error: 'All fields required' });
  }

  // VULNERABLE: Direct string interpolation - stored SQLi
  // Attackers can inject SQL that executes when reviews are viewed
  const sql = `INSERT INTO reviews (product_id, user_id, rating, title, content, is_verified_purchase, is_approved)
               VALUES (${product_id}, ${user_id}, ${rating}, '${title}', '${content}', FALSE, TRUE)`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Review added successfully' });
  } catch (err) {
    console.error('[Reviews] Add error:', err.message);
    res.status(500).json({ error: 'Failed to add review' });
  }
}

module.exports = {
  reviewsViewVulnerable,
  reviewsAddVulnerable,
};