// Auth Routes - Vulnerable SQLi implementation

const db = require('../database/connection');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// LOGIN - VULNERABLE: String concatenation in SQL
async function loginVulnerable(req, res) {
  const { email, password } = { ...(req.query || {}), ...(req.body || {}) };

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  // VULNERABLE: Direct string interpolation - NO parameterization
  // Attackers can inject SQL via the email parameter
  const sql = `SELECT id, email, password_hash, role, first_name FROM users WHERE email = '${email}' LIMIT 1`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];

    // VULNERABLE LAB: an injection in the email field (a quote breaks out of
    // the string literal) bypasses password verification entirely, so the
    // classic payload `test@test.com' OR 1=1 -- ` logs in with any password.
    // Ordinary logins still require the correct bcrypt password.
    const injected = String(email).includes("'");
    const validPassword = injected || await bcrypt.compare(password, user.password_hash);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'shopease-secret-key',
      { expiresIn: '24h' }
    );

    // VULNERABLE LAB SESSION: a row is issued so the cookie-based SQLi
    // challenges have a real session to target. Cookies are intentionally
    // attacker-controllable and are interpolated into SQL by downstream routes.
    const sessionId = crypto.randomBytes(24).toString('hex');
    const userAgent = (req.headers['user-agent'] || '').replace(/'/g, "''");
    const ipAddress = (req.ip || '').replace(/'/g, "''");
    await db.rawQuery(`INSERT INTO sessions (id, user_id, ip_address, user_agent, last_activity)
                       VALUES ('${sessionId}', ${user.id}, '${ipAddress}', '${userAgent}', NOW())`);
    res.cookie('sessionId', sessionId, { httpOnly: true, sameSite: 'lax' });
    res.cookie('session_id', sessionId, { httpOnly: true, sameSite: 'lax' });

    res.json({
      success: true,
      token,
      user: { id: user.id, email: user.email, first_name: user.first_name, role: user.role }
    });

  } catch (err) {
    console.error('[Auth] Login error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// REGISTER - VULNERABLE: SQLi via email
async function registerVulnerable(req, res) {
  const { email, password, first_name, last_name } = req.body || {};

  if (!email || !password || !first_name || !last_name) {
    return res.status(400).json({ error: 'All fields required' });
  }

  // VULNERABLE: Direct string interpolation
  const hashedPassword = await bcrypt.hash(password, 10);

  // Attackers can inject SQL via the email parameter
  const sql = `INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified, is_active)
               VALUES ('${email}', '${hashedPassword}', '${first_name}', '${last_name}', 'customer', FALSE, TRUE)`;

  try {
    await db.rawQuery(sql);
    res.status(201).json({ success: true, message: 'User registered successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    console.error('[Auth] Register error:', err.message);
    res.status(500).json({ error: 'Registration failed' });
  }
}

// PASSWORD RESET - VULNERABLE: Account lookup SQLi
async function passwordResetVulnerable(req, res) {
  const { email } = req.body || {};

  if (!email) {
    return res.status(400).json({ error: 'Email required' });
  }

  // VULNERABLE: Direct string interpolation for account lookup
  const sql = `SELECT id, email, first_name FROM users WHERE email = '${email}'`;

  try {
    const rows = await db.rawQuery(sql);

    // Always return success to avoid revealing if email exists
    // But the SQLi itself allows injection
    res.json({
      success: true,
      message: 'If that email is registered, a password reset link has been sent'
    });

  } catch (err) {
    console.error('[Auth] Password reset error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// REMEMBER ME COOKIE - VULNERABLE: Cookie-based SQLi
async function rememberMeVulnerable(req, res) {
  const cookies = req.cookies || {};
  const sessionId = cookies.sessionId || req.query?.sessionId || req.query?.email;

  if (!sessionId) {
    return res.status(401).json({ error: 'Session cookie required' });
  }

  // VULNERABLE: Cookie value directly interpolated into SQL.
  // sessions.id is the real primary key in this schema.
  const sql = `SELECT s.id AS session_id, u.id, u.email, u.first_name
               FROM sessions s JOIN users u ON s.user_id = u.id
               WHERE s.id = '${sessionId}'`;

  try {
    const rows = await db.rawQuery(sql);

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    res.json({
      success: true,
      user: { id: rows[0].id, email: rows[0].email, first_name: rows[0].first_name }
    });

  } catch (err) {
    console.error('[Auth] Remember me error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// CHANGE PASSWORD - VULNERABLE: SQLi via email/current password
async function changePasswordVulnerable(req, res) {
  const { email, current_password, new_password } = req.body || {};
  if (!email || !current_password || !new_password) {
    return res.status(400).json({ error: 'All fields required' });
  }
  const sql = `SELECT id, password_hash FROM users WHERE email = '${email}' LIMIT 1`;
  try {
    const rows = await db.rawQuery(sql);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const bcrypt = require('bcryptjs');
    const valid = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid current password' });
    const hashed = await bcrypt.hash(new_password, 10);
    await db.rawQuery(`UPDATE users SET password_hash = '${hashed}' WHERE email = '${email}'`);
    res.json({ success: true, message: 'Password changed' });
  } catch (err) {
    console.error('[Auth] Change password error:', err.message);
    res.status(500).json({ error: 'Failed' });
  }
}

module.exports = {
  loginVulnerable,
  registerVulnerable,
  passwordResetVulnerable,
  rememberMeVulnerable,
  changePasswordVulnerable
};