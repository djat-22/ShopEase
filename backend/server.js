// ShopEase Backend - Vulnerable Node.js + Express server
// SQL injection training lab

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

// Import database module
const db = require('./database/connection');

// Import route modules
const authRoutes = require('./routes/auth');
const productsRoutes = require('./routes/products');
const searchRoutes = require('./routes/search');
const categoriesRoutes = require('./routes/categories');
const cartRoutes = require('./routes/cart');
const checkoutRoutes = require('./routes/checkout');
const ordersRoutes = require('./routes/orders');
const reviewsRoutes = require('./routes/reviews');
const couponsRoutes = require('./routes/coupons');
const usersRoutes = require('./routes/users');
const wishlistRoutes = require('./routes/wishlist');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');
const headersRoutes = require('./routes/headers');
const sessionsRoutes = require('./routes/sessions');
const metadataRoutes = require('./routes/metadata');
const challengesRoutes = require('./routes/challenges');
const advancedRoutes = require('./routes/advanced');
const challengeDetector = require('./detectors/challengeDetector');
const labRunner = require('./testing/runner');
const appRoutes = require('./routes/appRoutes');
const appLabApi = require('./routes/appLabApi');

const app = express();
const PORT = process.env.PORT || 8080;
// Isolated lab default: never expose the vulnerable API publicly.
// Set HOST=0.0.0.0 only inside the disposable Docker network.
const HOST = process.env.HOST || '127.0.0.1';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
// Automatic challenge detection: only requests from the real storefront client
// (which sends this header) can mark a challenge solved in the UI.
app.use(challengeDetector.middleware);

// Manual challenge mode: never expose case payloads, hints, or auto-run
// endpoints to the browser. Set SHOPEASE_ENABLE_TEST_APIS=1 only for local
// instructor diagnostics.
function testApisOnly(req, res, next) {
  if (process.env.SHOPEASE_ENABLE_TEST_APIS !== '1') {
    return res.status(404).json({ error: 'Not found' });
  }
  return next();
}

app.use(express.static(path.join(__dirname, '../frontend/dist')));

// AUTHENTICATION ROUTES (Vulnerable: SQLi in login/register)

// Login - VULNERABLE: authentication bypass via SQLi
app.get('/api/auth/login', authRoutes.loginVulnerable);
app.post('/api/auth/login', authRoutes.loginVulnerable);

// Register - VULNERABLE: SQLi via email
app.post('/api/auth/register', authRoutes.registerVulnerable);

// Password reset - VULNERABLE: account lookup SQLi
app.post('/api/auth/password-reset', authRoutes.passwordResetVulnerable);
app.post('/api/auth/change-password', authRoutes.changePasswordVulnerable);

// Remember me cookie - VULNERABLE: cookie-based SQLi
app.get('/api/auth/remember-me', authRoutes.rememberMeVulnerable);

// PRODUCT ROUTES (Vulnerable: UNION, error, blind SQLi)

// Product list - VULNERABLE: UNION/order SQLi via sort, limit
app.get('/api/products/list', productsRoutes.productListVulnerable);

// Product search - VULNERABLE: error, UNION, blind, time-based SQLi
app.get('/api/products/search', searchRoutes.productSearchVulnerable);

// Product details - VULNERABLE: ID-based SQLi
app.get('/api/products/details', productsRoutes.productDetailsVulnerable);

// Autocomplete - VULNERABLE: blind SQLi
app.get('/api/search/autocomplete', searchRoutes.autocompleteVulnerable);

// Filter variations (encoding/comment bypass)
app.get('/api/products/filter', productsRoutes.filterVulnerable);

// CATEGORIES (Vulnerable: numeric/filter SQLi)

app.get('/api/categories/list', categoriesRoutes.categoryListVulnerable);
app.get('/api/categories/products', categoriesRoutes.categoryProductsVulnerable);

// CART (Vulnerable: numeric SQLi)

app.get('/api/cart', cartRoutes.cartViewVulnerable);
app.post('/api/cart/quantity', cartRoutes.cartQuantityVulnerable);
app.post('/api/cart/add', cartRoutes.cartAddVulnerable);

// WISHLIST (Vulnerable: ID-based SQLi)

app.get('/api/wishlist', wishlistRoutes.wishlistViewVulnerable);
app.post('/api/wishlist/add', wishlistRoutes.wishlistAddVulnerable);

// CHECKOUT (Vulnerable: multi-parameter SQLi)

app.post('/api/checkout', checkoutRoutes.checkoutVulnerable);

// ORDERS (Vulnerable: blind SQLi)

app.get('/api/orders/history', ordersRoutes.ordersHistoryVulnerable);
app.get('/api/orders/track', ordersRoutes.orderTrackingVulnerable);
app.get('/api/invoices/lookup', ordersRoutes.invoiceLookupVulnerable);

// REVIEWS (Vulnerable: stored and second-order SQLi)

app.get('/api/products/reviews', reviewsRoutes.reviewsViewVulnerable);
app.post('/api/products/reviews', reviewsRoutes.reviewsAddVulnerable);

// USER PROFILE (Vulnerable: second-order SQLi)

app.get('/api/users/profile', usersRoutes.profileViewVulnerable);
app.put('/api/users/profile', usersRoutes.profileUpdateVulnerable);

// COUPONS (Vulnerable: string-based SQLi)

app.post('/api/coupons/validate', couponsRoutes.couponValidateVulnerable);

// ADMIN (Vulnerable: UNION, stacked, blind SQLi)

app.get('/api/admin/users', adminRoutes.adminUsersVulnerable);
app.get('/api/admin/products', adminRoutes.adminProductsVulnerable);
app.get('/api/admin/reports', adminRoutes.adminReportsVulnerable);
app.get('/api/admin/orders', adminRoutes.adminOrdersVulnerable);
app.post('/api/admin/operations', adminRoutes.adminOperationsVulnerable);

// REST API (Vulnerable: JSON SQLi, parameter SQLi)
app.get('/api/rest/products', apiRoutes.restProductsVulnerable);
app.get('/api/rest/users', apiRoutes.restUsersVulnerable);
app.get('/api/rest/orders', apiRoutes.restOrdersVulnerable);

// HEADER PROCESSING (Vulnerable: header-based SQLi)

app.get('/api/headers/process', headersRoutes.headerProcessVulnerable);

// SESSION VALIDATION (Vulnerable: cookie SQLi)

app.get('/api/sessions/validate', sessionsRoutes.sessionValidateVulnerable);

// METADATA ENUMERATION (Vulnerable: metadata SQLi)

app.get('/api/metadata/enumerate', metadataRoutes.metadataEnumerateVulnerable);

// CHALLENGE DASHBOARD (API)

app.get('/api/challenges', challengesRoutes.listChallenges);
app.get('/api/challenges/catalog', challengesRoutes.getCatalog);
app.get('/api/challenges/progress', challengesRoutes.getProgress);
app.get('/api/challenges/leaderboard', challengesRoutes.getLeaderboard);
app.get('/api/challenges/scoreboard', challengesRoutes.getScoreboard);
app.get('/api/challenges/:id', challengesRoutes.getChallenge);

// REALISTIC VULNERABLE APP ROUTES (normal application URLs)
app.use('/api/app-lab', testApisOnly, appLabApi);
app.use('/', appRoutes);

// ADVANCED / SECOND-ORDER LAB ROUTES (all vulnerable)

// INSERT-based stored search and true second-order read-back
app.post('/api/search/save', advancedRoutes.searchSave);
app.get('/api/search/second-order', advancedRoutes.searchSecondOrder);

// Second-order through profile, reviews, addresses and admin audit data
app.get('/api/users/profile/second-order', advancedRoutes.profileSecondOrder);
app.get('/api/products/reviews/second-order', advancedRoutes.reviewSecondOrder);
app.get('/api/admin/second-order', advancedRoutes.adminSecondOrder);
app.post('/api/addresses', advancedRoutes.addressAdd);
app.get('/api/addresses/lookup', advancedRoutes.addressLookup);

// GROUP BY identifier injection and DELETE-based sinks
app.get('/api/products/group', advancedRoutes.groupBy);
app.post('/api/cart/remove', advancedRoutes.cartRemove);
app.post('/api/wishlist/remove', advancedRoutes.wishlistRemove);

// Nested/subquery JSON filter (handler existed but was not mounted)
app.get('/api/rest/filter', apiRoutes.apiFilteringVulnerable);

// LAB TEST RUNNER API (executes real requests against this server)
app.get('/api/lab/tests', testApisOnly, (req, res) => {
  res.json(labRunner.listCases(req.query));
});
app.post('/api/lab/tests/run', testApisOnly, async (req, res) => {
  const { mode = 'all', category, ids } = req.body || {};
  try {
    let report;
    if (mode === 'category' && category) report = await labRunner.runCategory(category);
    else if (mode === 'ids' && Array.isArray(ids)) report = await labRunner.runByIds(ids);
    else report = await labRunner.runAll();
    res.json({ success: true, report });
  } catch (err) {
    console.error('[LabRunner] Run error:', err.message);
    res.status(500).json({ error: 'Test execution failed', dbError: err.message });
  }
});
app.get('/api/lab/tests/reports', testApisOnly, (req, res) => {
  res.json({ success: true, reports: labRunner.listReports() });
});
app.get('/api/lab/tests/reports/latest', testApisOnly, (req, res) => {
  const report = labRunner.getReport(req.query.name);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json({ success: true, report });
});
app.post('/api/lab/tests/rerun-failed', testApisOnly, async (req, res) => {
  try {
    res.json({ success: true, report: await labRunner.rerunFailed() });
  } catch (err) {
    res.status(500).json({ error: 'Rerun failed', dbError: err.message });
  }
});

// SERVE FRONTEND (catch-all)

// Stub vulnerable endpoints for remaining challenges
app.get('/api/metadata/dbms', async (req, res) => {
  const q = req.query.query || '';
  try { const rows = await db.rawQuery(`SELECT ${q}`); res.json({ success: true, rows }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/search/history', async (req, res) => {
  const q = req.query.query || '';
  try { const rows = await db.rawQuery(`SELECT * FROM search_history WHERE query LIKE '%${q}%'`); res.json({ success: true, rows }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/search/oob', async (req, res) => {
  const q = req.query.q || '';
  const marker = req.query.marker || '';
  try {
    const rows = await db.rawQuery(`SELECT * FROM products WHERE name LIKE '%${q}%'`);
    let callbacks = [];
    if (marker) {
      // Lab-only OOB simulation: the callback is recorded in a local table.
      // No host files, DNS, or external systems are accessed.
      await db.rawQuery(
        `INSERT INTO oob_callbacks (marker, data) VALUES ('${marker}', (SELECT DATABASE()))`
      );
      callbacks = await db.rawQuery(
        `SELECT marker, data, created_at FROM oob_callbacks WHERE marker LIKE '%${marker}%'`
      );
    }
    res.json({ success: true, rows, oob: callbacks });
  } catch (e) {
    res.status(500).json({ error: 'Search failed', dbError: e.message });
  }
});

// Removed API routes return JSON 404 instead of SPA HTML.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

// START SERVER

// Optional second listener (PORT_ALT) so proxy tooling can target an alternate port.
const PORT_ALT = process.env.PORT_ALT ? Number(process.env.PORT_ALT) : null;

function listenOn(port, label) {
  return new Promise((resolve, reject) => {
    const srv = app.listen(port, HOST, () => {
      console.log(`[ShopEase] Vulnerable lab server running on http://${HOST}:${port} (${label})`);
      resolve(srv);
    });
    srv.on('error', reject);
  });
}

db.testConnection().then(async () => {
  // Every container restart begins with a clean challenge state.
  await db.rawQuery('DELETE FROM challenge_progress');
  console.log('[ShopEase] Challenge progress reset on startup');
  await listenOn(PORT, 'primary');
  if (PORT_ALT && PORT_ALT !== PORT) await listenOn(PORT_ALT, 'alt/proxy').catch(err => {
    console.warn(`[ShopEase] Could not bind alternate port ${PORT_ALT}:`, err.message);
  });
}).catch((err) => {
  console.error('[ShopEase] Failed to start:', err.message);
});

module.exports = app;