const { run, pick, send } = require('./_helpers');
module.exports = async function insertBased(req, res) {
  const email = pick(req, 'email') ?? `lab_${Date.now()}@example.test`;
  const first = pick(req, 'first_name') ?? 'Lab';
  const last = pick(req, 'last_name') ?? 'User';
  const sql = `INSERT INTO users (email, password_hash, first_name, last_name, role, is_active, email_verified) VALUES ('${email}','x','${first}','${last}','customer',1,0)`;
  const result = await run(sql);
  send(res, result, { category: 'INSERT-Based', endpoint: '/vulnerable/sqli/insert-based', parameter: 'email', payload: email, data: { insertId: result.rows?.insertId } });
};
