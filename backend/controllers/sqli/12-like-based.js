const { run, pick, send } = require('./_helpers');
module.exports = async function likeBased(req, res) {
  const name = pick(req, 'name') ?? '';
  const sql = `SELECT id, name, price FROM products WHERE name LIKE '%${name}%' LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'LIKE-Based', endpoint: '/vulnerable/sqli/like-based', parameter: 'name', payload: name });
};
