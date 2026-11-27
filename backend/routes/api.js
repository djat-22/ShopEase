// REST API Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// REST PRODUCTS - VULNERABLE: JSON-based SQLi
async function restProductsVulnerable(req, res) {
  const { filters } = req.query;

  if (!filters) {
    return res.status(400).json({ error: 'Filters required' });
  }

  // VULNERABLE: JSON filters directly interpolated into SQL
  // Attackers can inject via the JSON string
  let filterObj;
  try {
    filterObj = JSON.parse(filters);
  } catch (e) {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  let sql = 'SELECT id, sku, name, price FROM products WHERE is_active = TRUE';

  if (filterObj.category) {
    sql += ` AND category_id = '${filterObj.category}'`;
  }
  if (filterObj.brand) {
    sql += ` AND brand = '${filterObj.brand}'`;
  }
  if (filterObj.minPrice !== undefined) {
    sql += ` AND price >= ${filterObj.minPrice}`;
  }
  if (filterObj.maxPrice !== undefined) {
    sql += ` AND price <= ${filterObj.maxPrice}`;
  }
  if (filterObj.search) {
    sql += ` AND name LIKE '%${filterObj.search}%'`;
  }

  const sqlQuery = `SELECT id, sku, name, price FROM products WHERE is_active = TRUE`;
  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, products: rows });
  } catch (err) {
    console.error('[REST API] Products error:', err.message);
    res.status(500).json({ error: 'Failed to load products' });
  }
}

// REST USERS - VULNERABLE: Parameter SQLi
async function restUsersVulnerable(req, res) {
  const { username } = req.query;

  if (!username) {
    return res.status(400).json({ error: 'Username required' });
  }

  // VULNERABLE: Username directly interpolated
  const sql = `SELECT id, email, first_name, last_name, role FROM users WHERE email LIKE '%${username}%'`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, user: rows[0] || null });
  } catch (err) {
    console.error('[REST API] Users error:', err.message);
    res.status(500).json({ error: 'Failed to load user' });
  }
}

// REST ORDERS - VULNERABLE: Numeric SQLi
async function restOrdersVulnerable(req, res) {
  const { order_id } = req.query;

  if (!order_id) {
    return res.status(400).json({ error: 'Order ID required' });
  }

  // VULNERABLE: Numeric ID directly interpolated
  const sql = `SELECT id, order_number, user_id, total_amount, status FROM orders WHERE id = ${order_id}`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, order: rows[0] || null });
  } catch (err) {
    console.error('[REST API] Orders error:', err.message);
    res.status(500).json({ error: 'Failed to load order' });
  }
}

// REST API FILTERING - VULNERABLE: Nested query SQLi
async function apiFilteringVulnerable(req, res) {
  const { filters } = req.query;

  if (!filters) {
    return res.status(400).json({ error: 'Filters required' });
  }

  // VULNERABLE: Nested query construction with unsanitized filters
  let sql = `(SELECT id, name, price FROM products WHERE is_active = TRUE `;

  try {
    const filterArr = JSON.parse(filters);
    if (filterArr.category) {
      sql += `AND category_id = '${filterArr.category}' `;
    }
    if (filterArr.brand) {
      sql += `AND brand LIKE '%${filterArr.brand}%' `;
    }
  } catch (e) {
    return res.status(400).json({ error: 'Invalid filters JSON' });
  }

  sql += `)`;

  // Second part of nested query
  sql += ` UNION SELECT id, name, price FROM products WHERE 1=1--`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, products: rows });
  } catch (err) {
    console.error('[REST API] Filter error:', err.message);
    res.status(500).json({ error: 'Failed to filter products' });
  }
}

// METADATA ENUMERATION - VULNERABLE: DBMS-specific SQLi
async function metadataEnumerateVulnerable(req, res) {
  const { category } = req.query;

  if (!category) {
    return res.status(400).json({ error: 'Category parameter required' });
  }

  // VULNERABLE: Direct interpolation - metadata enumeration possible
  const sql = `SELECT table_name, column_name, data_type
               FROM information_schema.columns
               WHERE table_schema = '${category}'
               AND table_name LIKE '%%'`;  // Will fail but possible injection

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, metadata: rows });
  } catch (err) {
    console.error('[Metadata] Enumerate error:', err.message);
    res.status(500).json({ error: 'Metadata enumeration failed' });
  }
}

module.exports = {
  restProductsVulnerable,
  restUsersVulnerable,
  restOrdersVulnerable,
  apiFilteringVulnerable,
  metadataEnumerateVulnerable,
};