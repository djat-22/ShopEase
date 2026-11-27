const express = require('express');
const db = require('../database/connection');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const router = express.Router();
const Q_TIMEOUT = 5000;

function safeErr(res, err, fallback = 'Request failed') {
  console.error('[AppRoute]', err.message);
  return res.status(500).json({ error: fallback, dbError: err.message, code: err.code });
}

function userFromReq(req) {
  const headerUserId = Number(req.get('X-Shopease-User-Id'));
  return Number.isInteger(headerUserId) && headerUserId > 0 ? headerUserId : 1;
}

function orderNumber() { return 'ORD-' + Date.now() + '-' + Math.floor(Math.random() * 10000); }

// Only run the vulnerable JSON handler when the request looks like an API call.
// Browser navigation to the same paths (e.g. /search, /products) falls through to the SPA.
function getApi(handler) {
  return function (req, res, next) {
    const accept = String(req.headers.accept || '');
    const isApi =
      accept.includes('application/json') ||
      req.headers['x-shopease-detector'] === '1' ||
      req.headers['sec-fetch-dest'] === 'empty' ||
      !!req.headers['x-requested-with'];
    if (!isApi) return next();
    return handler(req, res, next);
  };
}

// AUTH
router.post('/login', async (req, res) => {
  const body = req.body || {};
  const email = body.email ?? req.query.email ?? '';
  const password = body.password ?? req.query.password ?? '';
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  // VULNERABLE: string-based auth bypass / error-based / blind in email
  const sql = `SELECT id, email, password_hash, role, first_name, last_name FROM users WHERE email = '${email}' AND is_active = TRUE LIMIT 5`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials', sqlContext: 'login.email' });
    const user = rows[0];
    const injected = String(email) !== String(user.email);
    const valid = injected || await bcrypt.compare(String(password), String(user.password_hash || ''));
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET || 'shopease-secret-key', { expiresIn: '24h' });
    const sessionId = crypto.randomBytes(24).toString('hex');
    const ua = String(req.headers['user-agent'] || '').replace(/'/g, "''");
    const ip = String(req.ip || '').replace(/'/g, "''");
    await db.rawQuery(`INSERT INTO sessions (id, user_id, ip_address, user_agent, last_activity) VALUES ('${sessionId}', ${Number(user.id)||0}, '${ip}', '${ua}', NOW())`, Q_TIMEOUT).catch(()=>{});
    res.cookie('sessionId', sessionId, { httpOnly: true, sameSite: 'lax' });
    res.cookie('session_id', sessionId, { httpOnly: true, sameSite: 'lax' });
    return res.json({ success: true, token, user: { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name, role: user.role } });
  } catch (err) { return safeErr(res, err, 'Login failed'); }
});

router.post('/registration', async (req, res) => {
  const body = req.body || {};
  const email = body.email ?? '';
  const password = body.password ?? '';
  const first_name = body.first_name ?? body.firstName ?? '';
  const last_name = body.last_name ?? body.lastName ?? '';
  if (!email || !password || !first_name || !last_name) return res.status(400).json({ error: 'All fields required' });
  const hashed = await bcrypt.hash(String(password), 10);
  // VULNERABLE: INSERT-based SQLi
  const sql = `INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified, is_active) VALUES ('${email}', '${hashed}', '${first_name}', '${last_name}', 'customer', FALSE, TRUE)`;
  try {
    const result = await db.rawQuery(sql, Q_TIMEOUT);
    return res.status(201).json({ success: true, message: 'User registered successfully', insertId: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already exists', dbError: err.message });
    return safeErr(res, err, 'Registration failed');
  }
});

router.post('/logout', async (req, res) => {
  const sid = req.cookies?.sessionId || req.cookies?.session_id || req.body?.session_id || '';
  if (sid) await db.rawQuery(`DELETE FROM sessions WHERE id = '${sid}'`, Q_TIMEOUT).catch(()=>{});
  res.clearCookie('sessionId'); res.clearCookie('session_id');
  return res.json({ success: true, message: 'Logged out' });
});

// PRODUCTS / SEARCH
router.get('/products', getApi(async (req, res) => {
  const q = req.query || {};
  const limit = q.limit ?? '20';
  const offset = q.offset ?? '0';
  const sort = q.sort ?? 'id';
  const dir = String(q.dir ?? q.order ?? 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  const category = q.category ?? q.category_id;
  const brand = q.brand;
  let sql = `SELECT id, sku, name, slug, short_description, price, category_id, brand, is_featured, stock_quantity, created_at FROM products WHERE is_active = TRUE`;
  if (category !== undefined && category !== '') sql += ` AND category_id = ${category}`;
  if (brand !== undefined && brand !== '') sql += ` AND brand = '${brand}'`;
  sql += ` ORDER BY ${sort} ${dir} LIMIT ${limit} OFFSET ${offset}`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, count: rows.length, products: rows, sqlContext: 'products.list' });
  } catch (err) { safeErr(res, err, 'Failed to load products'); }
}));

router.get('/product/:id', getApi(async (req, res) => {
  const id = req.params.id;
  const sql = `SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ${id} LIMIT 1`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    if (!rows.length) return res.status(404).json({ error: 'Product not found' });
    res.json({ success: true, product: rows[0] });
  } catch (err) { safeErr(res, err, 'Failed to load product'); }
}));

router.get('/search', getApi(async (req, res) => {
  const q = req.query.q ?? req.query.search ?? req.query.query ?? '';
  const sort = req.query.sort ?? 'id DESC';
  const limit = req.query.limit ?? '20';
  const sql = `SELECT id, sku, name, slug, description, short_description, price, category_id, brand, is_featured, stock_quantity, created_at
               FROM products WHERE is_active = TRUE AND (name LIKE '%${q}%' OR description LIKE '%${q}%' OR brand LIKE '%${q}%')
               ORDER BY ${sort} LIMIT ${limit}`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, count: rows.length, products: rows, query: q, sqlContext: 'search' });
  } catch (err) {
    console.error('[AppRoute]', err.message);
    return res.status(500).json({
      success: false,
      error: { type: 'SQL_ERROR', message: err.message, code: err.code }
    });
  }
}));

router.get('/category/:name', getApi(async (req, res) => {
  const name = req.params.name;
  // Accept both numeric category id (storefront links) and slug; both stay injectable.
  const idCond = /^\d+$/.test(String(name)) ? ` OR c.id = ${name}` : '';
  const sql = `SELECT p.id, p.sku, p.name, p.price, p.short_description, p.stock_quantity, p.brand, p.is_featured, p.category_id, c.name AS category_name
               FROM products p JOIN categories c ON p.category_id = c.id
               WHERE p.is_active = TRUE AND c.is_active = TRUE AND (c.slug = '${name}'${idCond}) ORDER BY p.created_at DESC`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, count: rows.length, products: rows, category: name });
  } catch (err) { safeErr(res, err, 'Failed to load category products'); }
}));

router.get('/products/sort', getApi(async (req, res) => {
  const sort = req.query.sort ?? req.query.orderBy ?? 'id';
  const dir = String(req.query.dir ?? req.query.direction ?? 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const sql = `SELECT id, name, price, category_id, brand, stock_quantity FROM products WHERE is_active = TRUE ORDER BY ${sort} ${dir} LIMIT 50`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, products: rows, sort, dir });
  } catch (err) { safeErr(res, err, 'Sort failed'); }
}));

router.get('/products/filter', getApi(async (req, res) => {
  const { category, min_price, max_price, brand, q } = req.query;
  let sql = `SELECT id, sku, name, price, category_id, brand, stock_quantity FROM products WHERE is_active = TRUE`;
  const conditions = [];
  if (category) conditions.push(`category_id = ${category}`);
  if (min_price) conditions.push(`price >= ${min_price}`);
  if (max_price) conditions.push(`price <= ${max_price}`);
  if (brand) conditions.push(`brand LIKE '%${brand}%'`);
  if (q) conditions.push(`(name LIKE '%${q}%' OR description LIKE '%${q}%')`);
  if (conditions.length) sql += ` AND ${conditions.join(' AND ')}`;
  sql += ` ORDER BY id DESC LIMIT 50`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, count: rows.length, products: rows });
  } catch (err) { safeErr(res, err, 'Filter failed'); }
}));

// USER
router.get('/profile', getApi(async (req, res) => {
  const user_id = req.query.user_id ?? req.query.id ?? userFromReq(req);
  const sql = `SELECT id, email, first_name, last_name, phone, role, email_verified, is_active, remember_token, reset_token, reset_token_expires, created_at, updated_at FROM users WHERE id = ${user_id} LIMIT 1`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, profile: rows[0], user: rows[0] });
  } catch (err) { safeErr(res, err, 'Failed to load profile'); }
}));

router.post('/profile/update', async (req, res) => {
  const body = req.body || {};
  const user_id = body.user_id ?? body.id ?? userFromReq(req);
  const first_name = body.first_name ?? body.firstName ?? '';
  const last_name = body.last_name ?? body.lastName ?? '';
  const phone = body.phone ?? '';
  // VULNERABLE: UPDATE-based SQLi and second-order storage
  const sql = `UPDATE users SET first_name='${first_name}', last_name='${last_name}', phone='${phone}', updated_at=NOW() WHERE id = ${user_id}`;
  try {
    const result = await db.rawQuery(sql, Q_TIMEOUT);
    const meta = JSON.stringify({ about: body.bio ?? body.about ?? '' , phone }).replace(/\\/g,'\\\\').replace(/'/g,"''");
    await db.rawQuery(`INSERT INTO audit_logs (action, entity_type, entity_id, new_values, ip_address) VALUES ('PROFILE_UPDATE','user',${Number(user_id)||0},'${meta}','${String(req.ip||'').replace(/'/g,"''")}')`, Q_TIMEOUT).catch(()=>{});
    res.json({ success: true, message: 'Profile updated', affectedRows: result.affectedRows });
  } catch (err) { safeErr(res, err, 'Failed to update profile'); }
});

router.post('/profile/preferences', async (req, res) => {
  const body = req.body || {};
  const user_id = body.user_id ?? userFromReq(req);
  const prefs = typeof body.preferences === 'string' ? body.preferences : JSON.stringify(body.preferences || body).replace(/\\/g,'\\\\').replace(/'/g,"''");
  // VULNERABLE: JSON/string stored for second-order use
  const sql = `INSERT INTO audit_logs (action, entity_type, entity_id, new_values, ip_address) VALUES ('PROFILE_PREFS','user',${Number(user_id)||0},'${prefs}','${String(req.ip||'').replace(/'/g,"''")}')`;
  try {
    const result = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, stored: true, id: result.insertId });
  } catch (err) { safeErr(res, err, 'Failed to save preferences'); }
});

router.get('/profile/render', getApi(async (req, res) => {
  const user_id = req.query.user_id ?? userFromReq(req);
  try {
    const stored = await db.rawQuery(`SELECT first_name, last_name FROM users WHERE id = ${user_id} LIMIT 1`, Q_TIMEOUT);
    if (!stored.length) return res.status(404).json({ error: 'User not found' });
    const name = stored[0].first_name || '';
    const rows = await db.rawQuery(`SELECT id, email, first_name, role FROM users WHERE first_name = '${name}' LIMIT 10`, Q_TIMEOUT);
    res.json({ success: true, stored: name, rows, stage: 'trigger' });
  } catch (err) { safeErr(res, err, 'Profile render failed'); }
}));

// SHOPPING
router.get('/cart', getApi(async (req, res) => {
  const sessionId = req.query.sessionId ?? req.query.session_id ?? req.cookies?.cart_session ?? 'guest';
  const sql = `SELECT ci.id, ci.product_id, ci.quantity, ci.price_at_time, p.name, p.price, p.stock_quantity
               FROM cart_items ci JOIN cart c ON ci.cart_id = c.id LEFT JOIN products p ON p.id = ci.product_id
               WHERE c.session_id = '${sessionId}'`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, cart: rows, items: rows });
  } catch (err) { safeErr(res, err, 'Failed to load cart'); }
}));

router.post('/cart/add', async (req, res) => {
  const body = req.body || {};
  const sessionId = body.sessionId ?? body.session_id ?? req.cookies?.cart_session ?? 'guest';
  const product_id = body.product_id ?? body.id;
  const quantity = body.quantity ?? 1;
  if (!product_id) return res.status(400).json({ error: 'product_id required' });
  try {
    await db.rawQuery(`INSERT INTO cart (session_id) SELECT '${sessionId}' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM cart WHERE session_id='${sessionId}')`, Q_TIMEOUT).catch(()=>{});
    const sql = `INSERT INTO cart_items (cart_id, product_id, quantity, price_at_time)
                 VALUES ((SELECT id FROM cart WHERE session_id='${sessionId}' LIMIT 1), ${product_id}, ${quantity}, (SELECT price FROM products WHERE id=${product_id} LIMIT 1))
                 ON DUPLICATE KEY UPDATE quantity = quantity + ${quantity}`;
    const result = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, message: 'Item added to cart', result });
  } catch (err) { safeErr(res, err, 'Failed to add item'); }
});

router.post('/cart/update', async (req, res) => {
  const body = req.body || {};
  const sessionId = body.sessionId ?? body.session_id ?? req.cookies?.cart_session ?? 'guest';
  const product_id = body.product_id ?? body.id;
  const quantity = body.quantity ?? 1;
  if (!product_id) return res.status(400).json({ error: 'product_id required' });
  const sql = `UPDATE cart_items ci JOIN cart c ON ci.cart_id=c.id SET ci.quantity = ${quantity} WHERE c.session_id='${sessionId}' AND ci.product_id = ${product_id}`;
  try {
    const result = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, message: 'Cart updated', affectedRows: result.affectedRows });
  } catch (err) { safeErr(res, err, 'Failed to update cart'); }
});

router.post('/checkout', async (req, res) => {
  const body = req.body || {};
  const billing = body.billing_address || body.billing || body;
  const payment_method = body.payment_method ?? billing.payment_method ?? 'credit_card';
  const coupon_code = body.coupon_code ?? body.coupon ?? '';
  const fallbackUserId = userFromReq(req);
  const total = Number(billing.total ?? 0);
  const discount = Number(billing.discount ?? 0);
  const shipping = Number(billing.shipping ?? 0);
  const tax = Number(billing.tax ?? 0);
  const email = billing.email ?? '';
  const first = billing.first_name ?? billing.firstName ?? '';
  const last = billing.last_name ?? billing.lastName ?? '';
  const addr1 = billing.address_line1 ?? billing.address ?? '';
  // VULNERABLE: multi-parameter SQLi in coupon/email/address/payment
  const sql = `INSERT INTO orders (order_number, user_id, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, coupon_id, coupon_code, shipping_address_id, billing_address_id, payment_method, payment_status)
               VALUES ('${orderNumber()}', COALESCE((SELECT id FROM users WHERE email='${email}' LIMIT 1), ${fallbackUserId}), 'pending', ${total}, ${discount}, ${shipping}, ${tax}, (${total}-${discount}+${shipping}+${tax}),
               (SELECT id FROM coupons WHERE code='${coupon_code}' LIMIT 1), '${coupon_code}',
               COALESCE((SELECT id FROM addresses WHERE first_name='${first}' AND last_name='${last}' AND address_line1='${addr1}' LIMIT 1), 1),
               COALESCE((SELECT id FROM addresses WHERE first_name='${first}' AND last_name='${last}' AND address_line1='${addr1}' LIMIT 1), 1),
               '${payment_method}', 'pending')`;
  try {
    const result = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, message: 'Checkout successful', orderId: result.insertId });
  } catch (err) { safeErr(res, err, 'Checkout failed'); }
});

router.get('/orders', getApi(async (req, res) => {
  const user_id = req.query.user_id ?? req.query.id ?? userFromReq(req);
  const sql = `SELECT id, order_number, status, total_amount, created_at, payment_status FROM orders WHERE user_id = ${user_id} ORDER BY id DESC LIMIT 50`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    res.json({ success: true, orders: rows });
  } catch (err) { safeErr(res, err, 'Failed to load orders'); }
}));

router.get('/order/:id', getApi(async (req, res) => {
  const id = req.params.id;
  const sql = `SELECT id, order_number, status, total_amount, subtotal, discount_amount, shipping_amount, tax_amount, payment_method, payment_status, payment_transaction_id AS tracking_number, shipped_at, delivered_at, created_at, coupon_code
               FROM orders WHERE id = ${id} LIMIT 1`;
  try {
    const rows = await db.rawQuery(sql, Q_TIMEOUT);
    if (!rows.length) return res.status(404).json({ error: 'Order not found' });
    res.json({ success: true, order: rows[0] });
  } catch (err) { safeErr(res, err, 'Failed to load order'); }
}));

module.exports = router;
