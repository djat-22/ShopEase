const { run, pick, send } = require('./_helpers');
module.exports = async function cookieBased(req, res) {
  const sid = req.cookies?.lab_session || req.get('cookie') || '';
  const sql = `SELECT id, user_id, ip_address, last_activity FROM sessions WHERE id = '${sid}' LIMIT 10`;
  const result = await run(sql);
  send(res, result, { category: 'Cookie-Based', endpoint: '/vulnerable/sqli/cookie-based', parameter: 'lab_session', payload: sid });
};
