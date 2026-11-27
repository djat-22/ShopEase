const { run, pick, send } = require('./_helpers');
module.exports = async function headerBased(req, res) {
  const ua = req.get('x-lab-ua') || req.get('user-agent') || '';
  const sql = `SELECT id, email, role FROM users WHERE first_name != '${ua}' LIMIT 10`;
  const result = await run(sql);
  send(res, result, { category: 'Header-Based', endpoint: '/vulnerable/sqli/header-based', parameter: 'x-lab-ua', payload: ua });
};
