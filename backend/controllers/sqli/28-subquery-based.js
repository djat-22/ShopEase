const { run, pick, send } = require('./_helpers');
module.exports = async function subquery(req, res) {
  const min = pick(req, 'min') ?? '0';
  const sql = `SELECT id, name, price FROM products WHERE price > (SELECT ${min}) AND is_active = TRUE LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'Subquery-Based', endpoint: '/vulnerable/sqli/subquery-based', parameter: 'min', payload: min });
};
