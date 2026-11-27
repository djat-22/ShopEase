// Search Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// PRODUCT SEARCH - VULNERABLE: Error-based, UNION, blind, time-based SQLi
async function productSearchVulnerable(req, res) {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Search query required' });
  }

  // VULNERABLE: Direct string interpolation - all SQLi types work
  const searchTerm = q;

  const sql = `SELECT id, sku, name, slug, description, short_description, price, category_id, brand, is_featured, stock_quantity, created_at FROM products WHERE is_active = TRUE
               AND (name LIKE '%${searchTerm}%' OR description LIKE '%${searchTerm}%' OR short_description LIKE '%${searchTerm}%')`;

  try {
    const rows = await db.rawQuery(sql, 4000);
    res.json({ success: true, count: rows.length, products: rows, query: searchTerm });
  } catch (err) {
    // VULNERABLE: raw MySQL/MariaDB error text is returned to the client.
    console.error('[Search] Search error:', err.message);
    res.status(500).json({ error: 'Search failed', dbError: err.message });
  }
}

// AUTOCOMPLETE - VULNERABLE: Blind SQLi
async function autocompleteVulnerable(req, res) {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Search query required' });
  }

  // VULNERABLE: Direct interpolation - blind SQLi works here too
  const query = q;

  const sql = `SELECT id, name, slug FROM products WHERE is_active = TRUE AND name LIKE '%${query}%' LIMIT 10`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, suggestions: rows });
  } catch (err) {
    console.error('[Search] Autocomplete error:', err.message);
    res.status(500).json({ error: 'Autocomplete failed' });
  }
}

module.exports = {
  productSearchVulnerable,
  autocompleteVulnerable,
};