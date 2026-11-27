const { run, pick, send } = require('./_helpers');
module.exports = async function errorBased(req, res) {
  const q = pick(req, 'q') ?? '';
  const sql = `SELECT id, name, price, brand FROM products WHERE is_active = TRUE AND name LIKE '%${q}%' LIMIT 10`;
  const result = await run(sql);
  send(res, result, { category: 'Error-Based', endpoint: '/vulnerable/sqli/error-based', parameter: 'q', payload: q });
};
