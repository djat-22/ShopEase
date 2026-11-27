const { run, pick, send } = require('./_helpers');
module.exports = async function postBody(req, res) {
  const email = req.body?.email ?? '';
  const sql = `SELECT id, email, role, first_name FROM users WHERE email = '${email}' LIMIT 10`;
  const result = await run(sql);
  send(res, result, { category: 'HTTP POST Body', endpoint: '/vulnerable/sqli/post-body', parameter: 'email', payload: email });
};
