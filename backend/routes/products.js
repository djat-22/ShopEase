// Products Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// PRODUCT LIST - VULNERABLE: ORDER BY and LIMIT SQLi
async function productListVulnerable(req, res) {
  const { sort = 'id', order = 'asc', limit = '10', offset = '0', category } = req.query;

  // VULNERABLE: Direct string interpolation in ORDER BY, LIMIT, OFFSET
  // Attackers can manipulate ORDER BY and LIMIT clauses
  let sql = `SELECT id, sku, name, slug, description, short_description, price, category_id, brand, is_featured, stock_quantity, created_at FROM products WHERE is_active = TRUE`;

  if (category) {
    sql += ` AND category_id = '${category}'`;
  }

  sql += ` ORDER BY ${sort} ${order}`;
  sql += ` LIMIT ${limit}`;
  sql += ` OFFSET ${offset}`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, count: rows.length, products: rows });
  } catch (err) {
    console.error('[Products] List error:', err.message);
    res.status(500).json({ error: 'Failed to load products' });
  }
}

// PRODUCT DETAILS - VULNERABLE: ID-based SQLi
async function productDetailsVulnerable(req, res) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'Product ID required' });
  }

  // VULNERABLE: ID directly interpolated into SQL
  const sql = `SELECT id, sku, name, slug, description, short_description, price, compare_at_price, cost_price, category_id, brand, weight, dimensions, is_featured, track_inventory, stock_quantity, low_stock_threshold FROM products WHERE id = '${id}'`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ success: true, product: rows[0] });

  } catch (err) {
    console.error('[Products] Details error:', err.message);
    res.status(500).json({ error: 'Failed to load product details' });
  }
}

// FILTER VARIATIONS - VULNERABLE: Encoding/comment bypass
async function filterVulnerable(req, res) {
  const { category, min_price, max_price, brand } = req.query;

  // VULNERABLE: Multiple parameters directly interpolated
  let sql = `SELECT id, sku, name, price, category_id, brand FROM products WHERE is_active = TRUE`;
  const conditions = [];

  if (category) {
    conditions.push(`category_id = '${category}'`);
  }
  if (min_price) {
    conditions.push(`price >= ${min_price}`);
  }
  if (max_price) {
    conditions.push(`price <= ${max_price}`);
  }
  if (brand) {
    conditions.push(`brand LIKE '%${brand}%'`);
  }

  if (conditions.length > 0) {
    sql += ` AND ${conditions.join(' AND ')}`;
  }

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, count: rows.length, products: rows });
  } catch (err) {
    console.error('[Products] Filter error:', err.message);
    res.status(500).json({ error: 'Failed to filter products' });
  }
}

module.exports = {
  productListVulnerable,
  productDetailsVulnerable,
  filterVulnerable,
};