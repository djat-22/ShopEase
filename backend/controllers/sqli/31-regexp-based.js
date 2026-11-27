const { run, pick, send } = require('./_helpers');
module.exports = async function regexpBased(req, res) {
  const pattern = pick(req, 'pattern') ?? '^a';
  const sql = `SELECT id, email, first_name FROM users WHERE email REGEXP '${pattern}' LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'REGEXP-Based', endpoint: '/vulnerable/sqli/regexp-based', parameter: 'pattern', payload: pattern });
};
