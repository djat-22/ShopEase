const db = require('../../database/connection');

// Auth Bypass - Vulnerable SQLi implementation
async function authBypass(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  // VULNERABLE: Direct string interpolation
  const sql = `SELECT id, email, role FROM users WHERE email = '${email}' AND password = '${password}' LIMIT 1`;

  try {
    const rows = await db.rawQuery(sql);
    if (rows.length > 0) {
      res.json({ success: true, user: rows[0] });
    } else {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
  } catch (err) {
    console.error('[AuthBypass] Error:', err.message);
    res.status(500).json({ error: 'Auth check failed', dbError: err.message });
  }
}

module.exports = {
  authBypass,
};
