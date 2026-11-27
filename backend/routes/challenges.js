// Challenges Routes - Challenge dashboard API for SQLi Academy
// Lab-only: all queries use raw interpolation.

const db = require('../database/connection');
const { getChallengeMetadata, getChallengeSolution } = require('../data/challengeLibrary');

// Challenge URLs are documented as CH-001...CH-050, while older UI rows use the
// numeric primary key. Accept both without changing the lab's raw-query model.
function challengeWhere(value) {
  const raw = String(value);
  return /^\d+$/.test(raw)
    ? `id = ${raw}`
    : `challenge_id = '${raw.replace(/'/g, "''")}'`;
}

// Manual mode: only the storefront page is revealed. No endpoint, parameter,
// hint, explanation, payload, or expected response leaves the server.
const SPECIAL_PAGES = {
  'CH-011': '/reviews', 'CH-012': '/settings', 'CH-013': '/wishlist',
  'CH-016': '/checkout', 'CH-018': '/orders', 'CH-021': '/admin',
  'CH-022': '/admin', 'CH-023': '/admin', 'CH-024': '/admin/dashboard',
  'CH-025': '/admin/dashboard', 'CH-026': '/admin/dashboard',
  'CH-027': '/admin/dashboard', 'CH-028': '/search', 'CH-029': '/login',
  'CH-030': '/settings', 'CH-031': '/admin/dashboard',
  'CH-032': '/admin/dashboard', 'CH-033': '/search', 'CH-035': '/products',
  'CH-037': '/admin/dashboard', 'CH-038': '/admin', 'CH-039': '/search',
  'CH-045': '/profile', 'CH-046': '/reviews', 'CH-047': '/admin',
  'CH-049': '/products',
};

function storefrontPage(id, endpoint = '') {
  if (SPECIAL_PAGES[id]) return SPECIAL_PAGES[id];
  const e = String(endpoint).toLowerCase();
  if (e.includes('/auth/login') || e.includes('/auth/remember') || e.includes('/sessions')) return '/login';
  if (e.includes('/auth/register')) return '/register';
  if (e.includes('/change-password')) return '/change-password';
  if (e.includes('/auth/password')) return '/password-reset';
  if (e.includes('/products/search') || e.includes('/search/')) return '/search';
  if (e.includes('/products/details')) return '/product/1';
  if (e.includes('/products/reviews')) return '/reviews';
  if (e.includes('/products') || e.includes('/rest/filter')) return '/products';
  if (e.includes('/categories')) return '/categories/1';
  if (e.includes('/cart')) return '/cart';
  if (e.includes('/wishlist')) return '/wishlist';
  if (e.includes('/checkout') || e.includes('/coupons')) return '/checkout';
  if (e.includes('/orders') || e.includes('/invoices')) return '/orders';
  if (e.includes('/users/profile')) return '/profile';
  if (e.includes('/metadata')) return '/admin';
  if (e.includes('/headers')) return '/settings';
  if (e.includes('/admin')) return '/admin';
  return '/challenges';
}

function publicChallenge(row) {
  const id = row.challenge_id || `CH-${String(row.id).padStart(3, '0')}`;
  const meta = getChallengeMetadata(id) || {};
  return {
    challengeId: id,
    title: row.title,
    category: row.category,
    difficulty: row.difficulty,
    points: row.points,
    is_active: Boolean(row.is_active),
    page: storefrontPage(id, meta.vulnerableEndpoint),
  };
}

async function listChallenges(req, res) {
  const { difficulty, category } = req.query;

  let sql = `SELECT id, challenge_id, title, difficulty, category, points, is_active
             FROM challenges WHERE is_active = TRUE`;

  if (difficulty) {
    sql += ` AND difficulty = '${difficulty}'`;
  }
  if (category) {
    sql += ` AND category = '${category}'`;
  }

  sql += ` ORDER BY id ASC`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, challenges: rows.map(publicChallenge) });
  } catch (err) {
    console.error('[Challenges] List error:', err.message);
    res.status(500).json({ error: 'Failed to load challenges' });
  }
}

async function getCatalog(req, res) {
  try {
    const rows = await db.rawQuery(
      'SELECT id, challenge_id, title, difficulty, category, points, is_active FROM challenges ORDER BY id'
    );
    const catalog = rows.map(publicChallenge);
    res.json({ success: true, catalog, total: catalog.length });
  } catch (err) {
    console.error('[Challenges] Catalog error:', err.message);
    res.status(500).json({ error: 'Failed to load catalog' });
  }
}

async function getChallenge(req, res) {
  const { id } = req.params;

  const sql = `SELECT id, challenge_id, title, difficulty, category, points, is_active
               FROM challenges WHERE ${challengeWhere(id)} AND is_active = TRUE`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    res.json({ success: true, challenge: publicChallenge(rows[0]) });

  } catch (err) {
    console.error('[Challenges] Get error:', err.message);
    res.status(500).json({ error: 'Failed to load challenge' });
  }
}

async function getProgress(req, res) {
  const { user_id } = req.query;

  if (!user_id) {
    return res.status(400).json({ error: 'User ID required' });
  }

  // Descriptions unlock only after a challenge is completed. Incomplete rows
  // intentionally return NULL so they cannot be read through the network tab.
  const sql = `SELECT c.challenge_id, cp.is_completed, cp.attempts, cp.completed_at,
                      CASE WHEN cp.is_completed THEN c.description ELSE NULL END AS description
               FROM challenge_progress cp
               JOIN challenges c ON cp.challenge_id = c.id
               WHERE cp.user_id = ${user_id}`;

  try {
    const rows = await db.rawQuery(sql);
    const progress = rows.map(row => {
      const output = { ...row };
      if (row.is_completed) {
        const solution = getChallengeSolution(row.challenge_id) || {};
        // Payload/explanation are added only for solved challenges. Hints and
        // raw SQL context are deliberately never returned.
        output.solution = {
          payload: row.payload || solution.payload || null,
          explanation: solution.explanation || row.description || null,
          result: solution.result || null
        };
      }
      return output;
    });
    res.json({ success: true, progress });
  } catch (err) {
    console.error('[Challenges] Progress error:', err.message);
    res.status(500).json({ error: 'Failed to load progress' });
  }
}

async function getLeaderboard(req, res) {
  const sql = `SELECT cp.user_id, u.email, u.first_name, u.last_name,
                      COUNT(*) AS completed_count,
                      SUM(CASE WHEN cp.is_completed THEN c.points ELSE 0 END) AS total_points
               FROM challenge_progress cp
               JOIN users u ON cp.user_id = u.id
               JOIN challenges c ON cp.challenge_id = c.id
               WHERE cp.is_completed = TRUE
               GROUP BY cp.user_id, u.email, u.first_name, u.last_name
               ORDER BY total_points DESC, completed_count DESC
               LIMIT 10`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, leaderboard: rows });
  } catch (err) {
    console.error('[Challenges] Leaderboard error:', err.message);
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
}

async function getScoreboard(req, res) {
  const sql = `SELECT cp.user_id, u.email, u.first_name, u.last_name,
                      c.challenge_id, c.title, c.points, cp.completed_at
               FROM challenge_progress cp
               JOIN users u ON cp.user_id = u.id
               JOIN challenges c ON cp.challenge_id = c.id
               WHERE cp.is_completed = TRUE
               ORDER BY cp.completed_at DESC`;

  try {
    const rows = await db.rawQuery(sql);
    res.json({ success: true, scoreboard: rows });
  } catch (err) {
    console.error('[Challenges] Scoreboard error:', err.message);
    res.status(500).json({ error: 'Failed to load scoreboard' });
  }
}

module.exports = {
  listChallenges,
  getCatalog,
  getChallenge,
  getProgress,
  getLeaderboard,
  getScoreboard
};
