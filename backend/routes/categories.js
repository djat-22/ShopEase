// Categories Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// CATEGORY LIST - VULNERABLE
async function categoryListVulnerable(req, res) {
  // Simple query - no user input normally, but endpoint exists for testing
  const sql = `SELECT id, name, slug, description, parent_id FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, categories: rows });
  } catch (err) {
    console.error('[Categories] List error:', err.message);
    res.status(500).json({ error: 'Failed to load categories' });
  }
}

// CATEGORY PRODUCTS - VULNERABLE: Numeric SQLi
async function categoryProductsVulnerable(req, res) {
  const { category_id } = req.query;

  if (!category_id) {
    return res.status(400).json({ error: 'Category ID required' });
  }

  // VULNERABLE: Numeric ID directly interpolated
  // Attackers can inject via category_id parameter
  const sql = `SELECT p.id, p.sku, p.name, p.price, p.short_description, p.stock_quantity, p.brand, p.is_featured, c.name AS category_name
               FROM products p
               JOIN categories c ON p.category_id = c.id
               WHERE p.is_active = TRUE AND c.is_active = TRUE AND p.category_id = ${category_id}
               ORDER BY p.created_at DESC`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, count: rows.length, products: rows });
  } catch (err) {
    console.error('[Categories] Products error:', err.message);
    res.status(500).json({ error: 'Failed to load category products' });
  }
}

module.exports = {
  categoryListVulnerable,
  categoryProductsVulnerable,
};