// Sessions Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// SESSION VALIDATION - VULNERABLE: Cookie-based SQLi
async function sessionValidateVulnerable(req, res) {
  const cookies = req.cookies || {};
  const session_id = cookies.session_id || cookies.sessionId || req.query?.token || req.query?.session_id;

  if (!session_id) {
    return res.status(401).json({ error: 'Session cookie required' });
  }

  // VULNERABLE: Cookie value directly interpolated into SQL
  const sql = `SELECT s.id, s.user_id, s.last_activity, u.email, u.first_name
               FROM sessions s
               JOIN users u ON s.user_id = u.id
               WHERE s.id = '${session_id}'`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    res.json({ success: true, session: rows[0] });

  } catch (err) {
    console.error('[Sessions] Validate error:', err.message);
    res.status(500).json({ error: 'Session validation failed' });
  }
}

module.exports = {
  sessionValidateVulnerable,
};