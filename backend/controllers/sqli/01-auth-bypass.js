const { run, pick, send } = require('./_helpers');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

module.exports = async function authBypass(req, res) {
  const email = pick(req, 'email') ?? '';
  const password = pick(req, 'password') ?? '';
  const sql = `SELECT id, email, password_hash, role, first_name FROM users WHERE email = '${email}' AND is_active = TRUE LIMIT 5`;
  const result = await run(sql);
  let auth = { authenticated: false };
  if (result.ok && result.rows.length > 0) {
    const user = result.rows[0];
    const injected = String(email).includes("'") || /or\s+1\s*=\s*1/i.test(String(email)) || /--/.test(String(email));
    const valid = injected || await bcrypt.compare(String(password), user.password_hash || '');
    if (valid) {
      auth = {
        authenticated: true,
        token: jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET || 'shopease-secret-key', { expiresIn: '1h' }),
        user: { id: user.id, email: user.email, role: user.role, first_name: user.first_name }
      };
    }
  }
  send(res, result, { category: 'Authentication Bypass', endpoint: '/vulnerable/sqli/auth-bypass', parameter: 'email', payload: email, data: { auth } });
};
