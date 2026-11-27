const { run, pick, send } = require('./_helpers');
module.exports = async function searchBased(req, res) {
  const q = pick(req, 'q') ?? '';
  const sql = `SELECT id, name, description, price FROM products WHERE is_active = TRUE AND (name LIKE '%${q}%' OR description LIKE '%${q}%') LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'Search-Based', endpoint: '/vulnerable/sqli/search-based', parameter: 'q', payload: q });
};
