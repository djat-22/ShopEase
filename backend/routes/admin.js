// Admin Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// ADMIN USERS - VULNERABLE: UNION-based SQLi
async function adminUsersVulnerable(req, res) {
  const { search } = req.query;

  if (!search) {
    return res.status(400).json({ error: 'Search parameter required' });
  }

  // VULNERABLE: Direct string interpolation in UNION query
  // Attackers can extract user data via UNION-based SQLi
  const sql = `SELECT id, email, first_name, last_name, role
               FROM users
               WHERE email LIKE '%${search}%'
               UNION SELECT password_hash, first_name, last_name, 'admin', role
               FROM users WHERE id = 1`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, users: rows });
  } catch (err) {
    console.error('[Admin] Users error:', err.message);
    res.status(500).json({ error: 'Failed to load admin users' });
  }
}

// ADMIN PRODUCTS - VULNERABLE: UNION-based metadata SQLi
async function adminProductsVulnerable(req, res) {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Search parameter required' });
  }

  // VULNERABLE: Direct string interpolation in UNION query
  // Attackers can extract table/column metadata
  const sql = `SELECT 'table' AS type, table_name, column_name, null AS value
               FROM information_schema.columns
               WHERE table_schema = 'shopease_lab'
               AND table_name LIKE '%${q}%'
               UNION SELECT 'data', CAST(id AS CHAR), name, CAST(price AS CHAR)
               FROM products
               WHERE id = 1`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, metadata: rows });
  } catch (err) {
    console.error('[Admin] Products error:', err.message);
    res.status(500).json({ error: 'Failed to load admin products' });
  }
}

// ADMIN REPORTS - VULNERABLE: Aggregate function SQLi
async function adminReportsVulnerable(req, res) {
  const { date_range } = req.query;

  if (!date_range) {
    return res.status(400).json({ error: 'Date range required' });
  }

  // VULNERABLE: Direct interpolation in aggregate query
  // Attackers can inject SQL functions and extract data
  const parts = String(date_range).split('..');
  const start = parts[0] || date_range;
  const end = parts[1] || start;
  const sql = `SELECT COUNT(*) AS total, SUM(price) AS revenue,
                GROUP_CONCAT(DISTINCT brand) AS brands
               FROM products
               WHERE created_at BETWEEN '${start}'
               AND '${end}'
               AND is_active = TRUE
               AND ('${date_range}' LIKE '%--%' OR '${date_range}' LIKE '%[_]%')`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, report: rows[0] });
  } catch (err) {
    console.error('[Admin] Reports error:', err.message);
    res.status(500).json({ error: 'Failed to load reports' });
  }
}

// ADMIN ORDERS - VULNERABLE: Boolean-based blind SQLi
async function adminOrdersVulnerable(req, res) {
  const { status } = req.query;

  if (!status) {
    return res.status(400).json({ error: 'Status parameter required' });
  }

  // VULNERABLE: Boolean-based blind SQLi
  // Attackers can extract data by observing response differences
  const sql = `SELECT id, order_number, total_amount, status, created_at
               FROM orders
               WHERE user_id = 1 AND status = '${status}'`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, orders: rows });
  } catch (err) {
    console.error('[Admin] Orders error:', err.message);
    res.status(500).json({ error: 'Failed to load admin orders' });
  }
}

// ADMIN OPERATIONS - VULNERABLE: Stacked query SQLi
async function adminOperationsVulnerable(req, res) {
  const { param } = req.query;

  if (!param) {
    return res.status(400).json({ error: 'Parameter required' });
  }

  // VULNERABLE: Stacked query with semicolon - allows multiple SQL statements
  const sql = `SELECT 1; ${param}; SELECT 2`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, results: rows });
  } catch (err) {
    console.error('[Admin] Operations error:', err.message);
    res.status(500).json({ error: 'Failed to execute operations' });
  }
}

module.exports = {
  adminUsersVulnerable,
  adminProductsVulnerable,
  adminReportsVulnerable,
  adminOrdersVulnerable,
  adminOperationsVulnerable,
};