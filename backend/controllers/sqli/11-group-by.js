const { run, pick, send } = require('./_helpers');
module.exports = async function groupBy(req, res) {
  const field = pick(req, 'field') ?? 'category_id';
  const sql = `SELECT ${field} AS grp, COUNT(*) AS total FROM products WHERE is_active = TRUE GROUP BY ${field}`;
  const result = await run(sql);
  send(res, result, { category: 'GROUP BY', endpoint: '/vulnerable/sqli/group-by', parameter: 'field', payload: field });
};
