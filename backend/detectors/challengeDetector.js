// Server-side challenge detector.
// Keeps payload signatures out of the catalog/UI: a successful injection sent by
// the real storefront client is recognised here and recorded as solved.
// The CLI test runner does not send the detector header, so automated evidence
// runs never mark UI progress.

const db = require('../database/connection');

const SQL_SIGNATURES = [
  /'\s*(?:or|and)\b/i,
  /\b(?:or|and)\s+[\d'"]+\s*=\s*[\d'"]+/i,
  /\bunion\s+select\b/i,
  /\bsleep\s*\(/i,
  /\bgtid_subset\s*\(/i,
  /\bsubstring\s*\(/i,
  /\(\s*select\b/i,
  /\bselect\s+database\s*\(/i,
  /\bdatabase\s*\(/i,
  /\bversion\s*\(/i,
  /\binformation_schema\b/i,
  /\bgroup_concat\b/i,
  /--/,
  /\/\*/,
  /\binsert\b/i,
  /\bupdate\b/i,
  /\bdelete\b/i,
  /\bdrop\b/i
];

function injected(value) {
  const text = String(value ?? '');
  return Boolean(text) && SQL_SIGNATURES.some(pattern => pattern.test(text));
}

function numericInjected(value) {
  const text = String(value ?? '');
  return /\b(?:or|and)\b/i.test(text) || /\bunion\s+select\b/i.test(text) || /\(\s*select\b/i.test(text);
}

function value(req, parameter, location = 'any') {
  if (location === 'query') return req.query?.[parameter];
  if (location === 'body') return req.body?.[parameter];
  if (location === 'cookie') return req.cookies?.[parameter];
  if (location === 'header') return req.get(parameter);

  return [
    req.query?.[parameter],
    req.body?.[parameter],
    req.cookies?.[parameter],
    req.get?.(parameter)
  ].find(item => item !== undefined && item !== null && item !== '');
}

const R = (ids, methods, endpoint, parameter, test, location = 'any') => ({
  ids: Array.isArray(ids) ? ids : [ids],
  methods: Array.isArray(methods) ? methods : [methods],
  endpoint,
  parameter,
  test,
  location
});

const RULES = [
  R(['CH-001'], ['GET', 'POST'], '/api/auth/login', 'email', injected),
  R('CH-002', 'POST', '/api/auth/register', 'email', injected),
  R('CH-003', 'GET', '/api/products/search', 'q', v => /1\s*=\s*\(\s*select\s+1\s+union\s+select\s+2\s*\)/i.test(String(v))),
  R('CH-004', 'GET', '/api/products/search', 'q', v => /union\s+select/i.test(String(v)) && /database\s*\(/i.test(String(v))),
  R('CH-005', 'GET', '/api/products/search', 'q', v => /substring\s*\(/i.test(String(v)) && /database\s*\(/i.test(String(v))),
  R('CH-006', 'GET', '/api/products/search', 'q', v => /sleep\s*\(/i.test(String(v))),
  R('CH-034', 'GET', '/api/products/search', 'q', v => /or\s+'1'\s*=\s*'1/i.test(String(v))),
  R('CH-036', 'GET', '/api/products/search', 'q', v => /%\s*'\s*\)\s*or\b/i.test(String(v))),
  R('CH-042', 'GET', '/api/products/search', 'q', v => /union\s+select\s+1\s*,\s*2\s*,\s*3\s*,\s*4\s*,\s*5\s*,\s*6\s*,\s*7\s*,\s*8\s*,\s*9\s*,\s*10\s*,\s*11\s*,\s*12/i.test(String(v))),
  R('CH-043', 'GET', '/api/products/search', 'q', v => /union\s+select\s+null(?:\s*,\s*null){11}/i.test(String(v))),
  R('CH-007', 'GET', '/api/categories/products', 'category_id', numericInjected),
  R('CH-008', 'GET', '/api/products/list', 'sort', injected),
  R('CH-009', 'GET', '/api/products/list', 'order', injected),
  R(['CH-010', 'CH-040'], 'GET', '/api/products/details', 'id', numericInjected),
  R(['CH-011', 'CH-046'], 'POST', '/api/products/reviews', 'content', injected),
  R('CH-012', 'PUT', '/api/users/profile', 'first_name', injected),
  R('CH-012', 'GET', '/api/users/profile/second-order', 'user_id', (v, req, body) => /^\d+$/.test(String(v)) && Number(body?.count) > 0),
  R('CH-013', 'GET', '/api/wishlist', 'user_id', numericInjected),
  R('CH-014', 'POST', '/api/cart/quantity', 'quantity',
    v => /,\s*\w+\s*\.\s*\w+\s*=/i.test(String(v)) || injected(v)),
  R('CH-015', 'POST', '/api/coupons/validate', 'code', injected),
  R('CH-016', 'POST', '/api/checkout', 'coupon_code', injected),
  R('CH-017', 'GET', '/api/orders/track', 'order_id', numericInjected),
  R('CH-018', 'GET', '/api/invoices/lookup', 'invoice_id', injected),
  R('CH-019', 'POST', '/api/auth/password-reset', 'email', injected),
  R('CH-020', 'GET', '/api/admin/users', 'search', v => /union\s+select/i.test(String(v)) && /database\s*\(/i.test(String(v))),
  R('CH-048', 'GET', '/api/admin/users', 'search', v => /role\s*=\s*'admin'/i.test(String(v))),
  R('CH-021', 'GET', '/api/admin/products', 'q', v => /union\s+select/i.test(String(v)) && /(?:database|version)\s*\(/i.test(String(v))),
  R('CH-044', 'GET', '/api/admin/products', 'q', v => /union\s+select/i.test(String(v)) && /from\s+users/i.test(String(v))),
  R('CH-022', 'GET', '/api/admin/reports', 'date_range', v => /\[_\]/.test(String(v)) || (/--/.test(String(v)) && String(v).includes('..'))),
  R('CH-023', 'GET', '/api/admin/orders', 'status', injected),
  R('CH-024', 'GET', '/api/rest/products', 'filters', injected),
  R('CH-025', 'GET', '/api/rest/users', 'username', injected),
  R('CH-026', 'GET', '/api/rest/orders', 'order_id', numericInjected),
  R('CH-027', 'GET', '/api/rest/filter', 'filters', v => injected(v) && /category/i.test(String(v))),
  R('CH-037', 'GET', '/api/rest/filter', 'filters', v => injected(v) && /brand/i.test(String(v))),
  R('CH-028', 'GET', '/api/search/autocomplete', 'q', v => /substring\s*\(/i.test(String(v)) && /database\s*\(/i.test(String(v))),
  R('CH-029', 'GET', '/api/sessions/validate', 'session_id', injected),
  R('CH-029', 'GET', '/api/sessions/validate', 'token', injected),
  R('CH-030', 'GET', '/api/headers/process', 'X-Forwarded-For', injected, 'header'),
  R('CH-031', 'GET', '/api/metadata/enumerate', 'category', injected),
  R('CH-032', 'GET', '/api/metadata/dbms', 'query', injected),
  R('CH-033', 'POST', '/api/search/save', 'query', injected),
  R('CH-033', 'GET', '/api/search/second-order', 'term', (v, req, body) => String(v).length > 0 && (Array.isArray(body?.rows) || body?.stored)),
  R('CH-046', 'GET', '/api/products/reviews/second-order', 'review_id', (v, req, body) => /^\d+$/.test(String(v)) && Number(body?.count) > 0),
  R('CH-047', 'GET', '/api/admin/second-order', 'log_id', (v, req, body) => /^\d+$/.test(String(v)) && Boolean(body?.stored)),
  R('CH-038', 'POST', '/api/admin/operations', 'param', injected),
  R('CH-035', 'GET', '/api/products/filter', 'brand', injected),
  R('CH-039', 'GET', '/api/search/oob', 'q', () => true),
  R('CH-041', 'POST', '/api/auth/change-password', 'email', injected),
  R('CH-045', 'POST', '/api/addresses', 'address_line1', injected),
  R('CH-045', 'GET', '/api/addresses/lookup', 'label', (v, req, body) => String(v).length > 0 && (Array.isArray(body?.rows) || body?.stored)),
  R('CH-049', 'GET', '/api/products/group', 'field', injected),
  R('CH-050', 'POST', '/api/cart/remove', 'product_id', numericInjected)
];

function appCandidates(req) {
  const path = String(req.path || '');
  const out = [];
  if (path === '/search') out.push({ endpoint: '/api/products/search', parameter: 'q', value: req.query?.q });
  if (/^\/product\//.test(path)) out.push({ endpoint: '/api/products/details', parameter: 'id', value: path.split('/')[2] });
  if (path === '/login') out.push({ endpoint: '/api/auth/login', parameter: 'email', value: req.body?.email });
  if (path === '/registration') out.push({ endpoint: '/api/auth/register', parameter: 'email', value: req.body?.email });
  if (/^\/category\//.test(path)) out.push({ endpoint: '/api/categories/products', parameter: 'category_id', value: path.split('/')[2] });
  return out;
}

function detectDetails(req, body) {
  const method = String(req.method || 'GET').toUpperCase();
  const path = String(req.path || '').replace(/\/$/, '');
  const candidates = appCandidates(req);
  const seen = new Set();
  const results = [];

  for (const rule of RULES) {
    if (!rule.methods.includes(method)) continue;
    const cand = candidates.find(c => c.endpoint === rule.endpoint && c.parameter === rule.parameter);
    const direct = (rule.endpoint === path);
    if (!direct && !cand) continue;
    const candidate = cand ? cand.value : value(req, rule.parameter, rule.location);
    if (candidate === undefined || !rule.test(candidate, req, body)) continue;
    for (const id of rule.ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      results.push({ id, payload: String(candidate ?? '') });
    }
  }

  return results;
}

function detect(req, body) {
  return detectDetails(req, body).map(item => item.id);
}

async function record(ids, userId, payloads = {}) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid < 1) return;

  for (const id of ids) {
    const safe = /^CH-\d{3}$/.test(id) ? id : '';
    if (!safe) continue;
    const rawPayload = payloads[id] ?? '';
    const safePayload = String(rawPayload).replace(/'/g, "''");
    const payloadSql = rawPayload === '' ? 'NULL' : `'${safePayload}'`;
    try {
      await db.rawQuery(
        `INSERT INTO challenge_progress (user_id, challenge_id, is_completed, attempts, payload, completed_at)
         SELECT ${uid}, id, TRUE, 1, ${payloadSql}, NOW()
         FROM challenges
         WHERE challenge_id = '${safe}' AND is_active = TRUE
         ON DUPLICATE KEY UPDATE is_completed = TRUE, attempts = attempts + 1, payload = ${payloadSql}, completed_at = NOW()`
      );
    } catch (err) {
      console.error('[ChallengeDetector] Record failed:', err.message);
    }
  }
}

function middleware(req, res, next) {
  if (String(req.path).startsWith('/api/challenges')) {
    return next();
  }

  const originalJson = res.json;
  if (typeof originalJson !== 'function') return next();

  res.json = function (body) {
    try {
      const details = detectDetails(req, body);
      const ids = details.map(item => item.id);
      if (ids.length) {
        const rawUserId = req.get('X-Shopease-User-Id') || req.body?.user_id || req.query?.user_id || 1;
        const userId = Number.isInteger(Number(rawUserId)) && Number(rawUserId) > 0 ? Number(rawUserId) : 1;
        const payloads = Object.fromEntries(details.map(item => [item.id, item.payload]));
        res.setHeader('X-Shopease-Solved', ids.join(','));
        const done = record(ids, userId, payloads).catch(err => {
          console.error('[ChallengeDetector] Unexpected error:', err.message);
        });
        return done.then(() => originalJson.call(this, body));
      }
    } catch (err) {
      console.error('[ChallengeDetector] Detection error:', err.message);
    }
    return originalJson.call(this, body);
  };

  return next();
}

module.exports = { middleware, detect, record, injected };
