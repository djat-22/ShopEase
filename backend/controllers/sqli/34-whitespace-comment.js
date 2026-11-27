const { run, pick, send } = require('./_helpers');
module.exports = async function whitespaceComment(req, res) {
  const q = pick(req, 'q') ?? '';
  const sql = `SELECT id, email, role FROM users WHERE email = '${q}' LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'Whitespace/Comment', endpoint: '/vulnerable/sqli/whitespace-comment', parameter: 'q', payload: q });
};
