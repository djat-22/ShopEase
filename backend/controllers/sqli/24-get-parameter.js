const { run, pick, send } = require('./_helpers');
module.exports = async function getParam(req, res) {
  const email = req.query?.email ?? '';
  const sql = `SELECT id, email, role, first_name FROM users WHERE email = '${email}' LIMIT 10`;
  const result = await run(sql);
  send(res, result, { category: 'HTTP GET Parameter', endpoint: '/vulnerable/sqli/get-parameter', parameter: 'email', payload: email });
};
