const { run, pick, send } = require('./_helpers');
module.exports = async function multi(req, res) {
  const username = pick(req, 'username') ?? '';
  const role = pick(req, 'role') ?? '';
  const sql = `SELECT id, email, first_name, role FROM users WHERE first_name = '${username}' AND role = '${role}' LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'Multi-Parameter', endpoint: '/vulnerable/sqli/multi-parameter', parameter: 'username,role', payload: { username, role } });
};
