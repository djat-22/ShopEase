// Orders Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// ORDER HISTORY - VULNERABLE: Blind SQLi
async function ordersHistoryVulnerable(req, res) {
  const { user_id } = req.query;

  if (!user_id) {
    return res.status(400).json({ error: 'User ID required' });
  }

  // VULNERABLE: User ID directly interpolated - blind SQLi possible
  const sql = `SELECT id, order_number, status, total_amount, created_at, payment_status
               FROM orders WHERE user_id = ${user_id}`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, orders: rows });
  } catch (err) {
    console.error('[Orders] History error:', err.message);
    res.status(500).json({ error: 'Failed to load orders' });
  }
}

// ORDER TRACKING - VULNERABLE: Blind SQLi
async function orderTrackingVulnerable(req, res) {
  const { order_id } = req.query;

  if (!order_id) {
    return res.status(400).json({ error: 'Order ID required' });
  }

  // VULNERABLE: Order ID directly interpolated - blind SQLi possible
  const sql = `SELECT id, order_number, status, payment_transaction_id AS tracking_number, shipped_at, delivered_at
               FROM orders WHERE id = ${order_id}`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, order: rows[0] || null });
  } catch (err) {
    console.error('[Orders] Tracking error:', err.message);
    res.status(500).json({ error: 'Failed to track order' });
  }
}

// INVOICE LOOKUP - VULNERABLE: Error-based SQLi
async function invoiceLookupVulnerable(req, res) {
  const { invoice_id } = req.query;

  if (!invoice_id) {
    return res.status(400).json({ error: 'Invoice ID required' });
  }

  // VULNERABLE: Direct interpolation - error-based SQLi forces error messages
  const sql = `SELECT id, order_number, total_amount, tax_amount, created_at
               FROM orders WHERE id = ${invoice_id}`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, invoices: rows });
  } catch (err) {
    // Error-based SQLi: database errors may include sensitive info
    console.error('[Orders] Invoice error:', err.message);
    res.status(500).json({ error: 'Database error occurred', details: err.message });
  }
}

module.exports = {
  ordersHistoryVulnerable,
  orderTrackingVulnerable,
  invoiceLookupVulnerable,
};